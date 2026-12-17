import { Inject, Injectable, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from '../../config/env.js';
import { normalizeName } from '../../common/text/normalize-name.js';
import { todayIn } from '../../domain/dates.js';
import { bankName, openingEntry, planAccount, type PlannedEntry } from '../../domain/pluggy.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import { toDbDate } from '../transactions/transaction.mapper.js';
import { PluggyClient, PluggyUnavailableError, type PluggyAccount } from '../pluggy/pluggy.client.js';

export const PLUGGY = Symbol('PLUGGY');

interface AccountPlan {
  pluggyId: string;
  name: string;
  kind: 'BANK' | 'CREDIT_CARD';
  accountId: string | null;
  balanceCents: number;
  entries: PlannedEntry[];
  imported: number;
}

export interface BankPreviewAccount {
  name: string;
  kind: 'BANK' | 'CREDIT_CARD';
  isNew: boolean;
  balanceCents: number | null;
  upcoming: number;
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
        kind: p.kind,
        isNew: p.accountId === null,
        balanceCents: p.kind === 'BANK' ? p.balanceCents : null,
        upcoming: p.entries.filter((e) => e.status === 'PENDING').length,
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
      data: { userId, name, normalizedName: normalizeName(name), kind: plan.kind, ofxAccountId: link(plan.pluggyId) },
      select: { id: true },
    });
    return account.id;
  }

  private async plan(userId: string): Promise<AccountPlan[]> {
    if (!this.client || !(await this.allowed(userId))) throw new NotFoundException('Conexão com o banco não configurada');
    try {
      const accounts = await this.client.accounts();
      const today = await this.today(userId);
      return await Promise.all(accounts.map((account) => this.planFor(userId, account, accounts, today)));
    } catch (error) {
      if (error instanceof PluggyUnavailableError) throw new ServiceUnavailableException('Não consegui falar com o banco agora. Tente de novo em instantes');
      throw error;
    }
  }

  private async planFor(userId: string, account: PluggyAccount, all: readonly PluggyAccount[], today: string): Promise<AccountPlan> {
    const card = account.type === 'CREDIT';
    const mine = await this.prisma.account.findFirst({ where: { userId, ofxAccountId: link(account.id) }, select: { id: true } });
    const known = mine
      ? new Set((await this.prisma.transaction.findMany({ where: { userId, accountId: mine.id, externalId: { startsWith: 'pluggy:' } }, select: { externalId: true } })).map((t) => t.externalId))
      : new Set<string | null>();
    const planned = planAccount(await this.client!.transactions(account.id), today);
    const opening = !card && known.size === 0 ? openingEntry(account.id, account.balance, planned) : null;
    const bank = bankName(all.find((a) => a.itemId === account.itemId && a.type === 'BANK')?.name ?? account.name);
    return {
      pluggyId: account.id,
      name: card ? `${bank} cartão` : bankName(account.name),
      kind: card ? 'CREDIT_CARD' : 'BANK',
      accountId: mine?.id ?? null,
      balanceCents: Math.round(account.balance * 100),
      entries: [...(opening ? [opening] : []), ...planned.filter((e) => !known.has(e.externalId))],
      imported: planned.filter((e) => known.has(e.externalId)).length,
    };
  }

  private async today(userId: string): Promise<string> {
    const settings = await this.prisma.userSettings.findUnique({ where: { userId }, select: { timezone: true } });
    return todayIn(settings?.timezone ?? 'America/Sao_Paulo');
  }

  private async allowed(userId: string): Promise<boolean> {
    const owner = this.config.get('PLUGGY_OWNER_EMAIL', { infer: true });
    if (!this.client || !owner) return false;
    const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { email: true } });
    return user?.email.toLowerCase() === owner.toLowerCase();
  }
}
