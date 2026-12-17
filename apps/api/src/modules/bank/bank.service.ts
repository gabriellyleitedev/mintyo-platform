import { Inject, Injectable, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from '../../config/env.js';
import { normalizeName } from '../../common/text/normalize-name.js';
import { bankName, openingEntry, planBankAccount, type PlannedEntry } from '../../domain/pluggy.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { toDbDate } from '../transactions/transaction.mapper.js';
import { PluggyClient, PluggyUnavailableError } from '../pluggy/pluggy.client.js';

export const PLUGGY = Symbol('PLUGGY');

interface AccountPlan {
  pluggyId: string;
  name: string;
  accountId: string | null;
  balanceCents: number;
  entries: PlannedEntry[];
  imported: number;
}

export interface BankPreviewAccount {
  name: string;
  isNew: boolean;
  balanceCents: number;
  newEntries: number;
  alreadyImported: number;
  openingCents: number | null;
}

const link = (pluggyId: string) => `pluggy:${pluggyId}`;

@Injectable()
export class BankService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService<Env, true>,
    @Inject(PLUGGY) private readonly client: PluggyClient | null,
  ) {}

  /** As credenciais são de uma pessoa só: o banco dela nunca aparece para outra conta */
  async status(userId: string): Promise<{ connected: boolean }> {
    return { connected: await this.allowed(userId) };
  }

  async preview(userId: string): Promise<{ accounts: BankPreviewAccount[] }> {
    const plans = await this.plan(userId);
    const isOpening = (e: PlannedEntry) => e.externalId.endsWith(':abertura');
    return {
      accounts: plans.map((p) => ({
        name: p.name,
        isNew: p.accountId === null,
        balanceCents: p.balanceCents,
        newEntries: p.entries.filter((e) => !isOpening(e)).length,
        alreadyImported: p.imported,
        openingCents: p.entries.find(isOpening)?.amountCents ?? null,
      })),
    };
  }

  async sync(userId: string): Promise<{ imported: number }> {
    const plans = await this.plan(userId);
    return this.prisma.$transaction(async (tx) => {
      const categories = new Map<string, string>();
      let imported = 0;
      for (const plan of plans) {
        const accountId = plan.accountId ?? (await this.createAccount(tx, userId, plan));
        for (const { type, category: name } of plan.entries) {
          const key = `${type}:${name}`;
          if (categories.has(key)) continue;
          const normalizedName = normalizeName(name);
          const category = await tx.category.upsert({
            where: { userId_type_normalizedName: { userId, type, normalizedName } },
            create: { userId, type, name, normalizedName },
            update: {},
            select: { id: true },
          });
          categories.set(key, category.id);
        }
        const { count } = await tx.transaction.createMany({
          skipDuplicates: true,
          data: plan.entries.map((e) => ({
            userId,
            accountId,
            categoryId: categories.get(`${e.type}:${e.category}`)!,
            externalId: e.externalId,
            type: e.type,
            status: e.status,
            completedAt: e.status === 'COMPLETED' ? new Date() : null,
            amountCents: BigInt(e.amountCents),
            date: toDbDate(e.date),
            paymentMethod: e.paymentMethod,
            description: e.description || null,
            transfer: e.transfer,
          })),
        });
        imported += count;
      }
      return { imported };
    });
  }

  private async createAccount(tx: Pick<PrismaService, 'account'>, userId: string, plan: AccountPlan): Promise<string> {
    const taken = await tx.account.findUnique({ where: { userId_normalizedName: { userId, normalizedName: normalizeName(plan.name) } }, select: { id: true } });
    const name = taken ? `${plan.name} (banco)` : plan.name;
    const account = await tx.account.create({
      data: { userId, name, normalizedName: normalizeName(name), kind: 'BANK', ofxAccountId: link(plan.pluggyId) },
      select: { id: true },
    });
    return account.id;
  }

  private async plan(userId: string): Promise<AccountPlan[]> {
    if (!this.client || !(await this.allowed(userId))) throw new NotFoundException('Conexão com o banco não configurada');
    try {
      const accounts = (await this.client.accounts()).filter((a) => a.type === 'BANK');
      return await Promise.all(accounts.map((a) => this.planAccount(userId, a)));
    } catch (error) {
      if (error instanceof PluggyUnavailableError) throw new ServiceUnavailableException('Não consegui falar com o banco agora. Tente de novo em instantes');
      throw error;
    }
  }

  private async planAccount(userId: string, account: { id: string; name: string; balance: number }): Promise<AccountPlan> {
    const mine = await this.prisma.account.findFirst({ where: { userId, ofxAccountId: link(account.id) }, select: { id: true } });
    const known = mine
      ? new Set((await this.prisma.transaction.findMany({ where: { userId, accountId: mine.id, externalId: { startsWith: 'pluggy:' } }, select: { externalId: true } })).map((t) => t.externalId))
      : new Set<string | null>();
    const all = planBankAccount(await this.client!.transactions(account.id));
    const opening = known.size === 0 ? openingEntry(account.id, account.balance, all) : null;
    return {
      pluggyId: account.id,
      name: bankName(account.name),
      accountId: mine?.id ?? null,
      balanceCents: Math.round(account.balance * 100),
      entries: [...(opening ? [opening] : []), ...all.filter((e) => !known.has(e.externalId))],
      imported: all.filter((e) => known.has(e.externalId)).length,
    };
  }

  private async allowed(userId: string): Promise<boolean> {
    const owner = this.config.get('PLUGGY_OWNER_EMAIL', { infer: true });
    if (!this.client || !owner) return false;
    const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { email: true } });
    return user?.email.toLowerCase() === owner.toLowerCase();
  }
}
