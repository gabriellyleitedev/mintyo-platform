import { Injectable } from '@nestjs/common';
import { aiCenter, type AiCenter, type CenterEntry } from '../../domain/ai-center.js';
import { addDays, startOfMonth, todayIn, type IsoDate } from '../../domain/dates.js';
import { centsFromBigInt, type Cents } from '../../domain/money.js';
import {
  balanceAt,
  balanceSeries,
  pendingByUrgency,
  periodTotals,
  weekSummary,
  type BalancePoint,
  type LedgerEntry,
  type PendingByUrgency,
  type PeriodTotals,
  type WeekSummary,
} from '../../domain/overview.js';
import { forecast, type Forecast, type Horizon } from '../../domain/forecast.js';
import { todayBoard, type TodayBoard, type TodayEntry } from '../../domain/today.js';
import { journey, type Journey, type JourneyEntry } from '../../domain/journey.js';
import { firstDayOf, lastDayOf, monthOf, monthResult, shiftMonth, type IsoMonth, type MonthResult } from '../../domain/result.js';
import { PrismaService } from '../../prisma/prisma.service.js';
import {
  toDbDate,
  toTransactionResponse,
  transactionInclude,
  type TransactionResponse,
} from '../transactions/transaction.mapper.js';

const DEFAULT_TIMEZONE = 'America/Sao_Paulo';
const SERIES_DAYS = 30;
const RECENT_COUNT = 4;

export interface Overview {
  date: IsoDate;
  hasTransactions: boolean;
  balance: Cents;
  monthChange: Cents;
  month: PeriodTotals;
  balanceSeries: BalancePoint[];
  pending: PendingByUrgency<TransactionResponse>;
  recent: TransactionResponse[];
  week: { current: WeekSummary; previous: WeekSummary };
}

export interface ResultResponse extends MonthResult {
  currentMonth: IsoMonth;
  firstMonth: IsoMonth | null;
}

export interface JourneyResponse {
  journey: Journey | null;
}

@Injectable()
export class DashboardService {
  constructor(private readonly prisma: PrismaService) {}

  private active(userId: string, scope?: readonly string[]) {
    return { userId, deletedAt: null, ...(scope?.length ? { accountId: { in: [...scope] } } : {}) };
  }

  private async categorizedEntries(userId: string, scope?: readonly string[]): Promise<JourneyEntry[]> {
    const rows = await this.prisma.transaction.findMany({
      where: this.active(userId, scope),
      select: {
        type: true, status: true, amountCents: true, transfer: true, date: true, paymentMethod: true,
        category: { select: { name: true } }, account: { select: { name: true, kind: true } },
      },
    });
    return rows.map((r) => ({
      type: r.type,
      status: r.status,
      amountCents: centsFromBigInt(r.amountCents),
      transfer: r.transfer,
      date: r.date.toISOString().slice(0, 10),
      category: r.category.name,
      account: r.account.name,
      card: r.account.kind === 'CREDIT_CARD',
      paymentMethod: r.paymentMethod,
    }));
  }

  async forecast(userId: string, horizon: Horizon, scope?: readonly string[]): Promise<Forecast> {
    const settings = await this.prisma.userSettings.findUnique({
      where: { userId },
      select: { timezone: true },
    });
    const today = todayIn(settings?.timezone ?? DEFAULT_TIMEZONE);
    return forecast(await this.categorizedEntries(userId, scope), today, horizon);
  }

  async journey(userId: string, scope?: readonly string[]): Promise<JourneyResponse> {
    const settings = await this.prisma.userSettings.findUnique({ where: { userId }, select: { timezone: true } });
    const today = todayIn(settings?.timezone ?? DEFAULT_TIMEZONE);
    const entries = await this.categorizedEntries(userId, scope);
    return { journey: journey(entries, today) };
  }

  /** Tela Hoje: o veredito do caixa, o dinheiro recuperado depois de cobrar e o que fazer agora. */
  async today(userId: string, scope?: readonly string[]): Promise<TodayBoard> {
    const settings = await this.prisma.userSettings.findUnique({ where: { userId }, select: { timezone: true } });
    const timezone = settings?.timezone ?? DEFAULT_TIMEZONE;
    const today = todayIn(timezone);
    const rows = await this.prisma.transaction.findMany({
      where: this.active(userId, scope),
      select: {
        id: true, type: true, status: true, amountCents: true, transfer: true, date: true, paymentMethod: true, description: true, completedAt: true,
        category: { select: { name: true } }, account: { select: { name: true, kind: true } }, contact: { select: { name: true } },
        charges: { select: { createdAt: true }, orderBy: { createdAt: 'asc' }, take: 1 },
      },
    });
    const entries: TodayEntry[] = rows.map((r) => ({
      id: r.id,
      type: r.type,
      status: r.status,
      amountCents: centsFromBigInt(r.amountCents),
      transfer: r.transfer,
      date: r.date.toISOString().slice(0, 10),
      category: r.category.name,
      contact: r.contact?.name ?? null,
      description: r.description,
      completedOn: r.completedAt && todayIn(timezone, r.completedAt),
      chargedOn: r.charges[0] ? todayIn(timezone, r.charges[0].createdAt) : null,
    }));
    const categorized = rows.map((r, i) => ({ ...entries[i], card: r.account.kind === 'CREDIT_CARD', account: r.account.name, paymentMethod: r.paymentMethod }));
    return todayBoard(entries, today, forecast(categorized, today, 30).lowest);
  }

  async aiCenter(userId: string, scope?: readonly string[]): Promise<AiCenter> {
    const settings = await this.prisma.userSettings.findUnique({ where: { userId }, select: { timezone: true } });
    const timezone = settings?.timezone ?? DEFAULT_TIMEZONE;
    const rows = await this.prisma.transaction.findMany({
      where: this.active(userId, scope),
      select: {
        id: true, type: true, status: true, amountCents: true, transfer: true, date: true, paymentMethod: true, origin: true, createdAt: true,
        category: { select: { name: true } }, account: { select: { name: true, kind: true } },
      },
    });
    const entries: CenterEntry[] = rows.map((r) => ({
      id: r.id,
      type: r.type,
      status: r.status,
      amountCents: centsFromBigInt(r.amountCents),
      transfer: r.transfer,
      date: r.date.toISOString().slice(0, 10),
      category: r.category.name,
      account: r.account.name,
      card: r.account.kind === 'CREDIT_CARD',
      paymentMethod: r.paymentMethod,
      origin: r.origin,
      createdOn: todayIn(timezone, r.createdAt),
    }));
    return aiCenter(entries, todayIn(timezone));
  }

  async result(userId: string, requestedMonth?: IsoMonth, scope?: readonly string[]): Promise<ResultResponse> {
    const settings = await this.prisma.userSettings.findUnique({ where: { userId }, select: { timezone: true } });
    const today = todayIn(settings?.timezone ?? DEFAULT_TIMEZONE);
    const currentMonth = monthOf(today);
    const month = requestedMonth ?? currentMonth;
    const active = this.active(userId, scope);

    const [rows, first] = await this.prisma.$transaction([
      this.prisma.transaction.findMany({
        where: {
          ...active,
          status: 'COMPLETED',
          date: { gte: toDbDate(firstDayOf(shiftMonth(month, -1))), lte: toDbDate(lastDayOf(month)) },
        },
        select: { type: true, status: true, amountCents: true, transfer: true, date: true, paymentMethod: true, category: { select: { name: true } } },
      }),
      this.prisma.transaction.findFirst({ where: active, select: { date: true }, orderBy: { date: 'asc' } }),
    ]);

    const entries = rows.map((r) => ({
      type: r.type,
      status: r.status,
      amountCents: centsFromBigInt(r.amountCents),
      transfer: r.transfer,
      date: r.date.toISOString().slice(0, 10),
      category: r.category.name,
      paymentMethod: r.paymentMethod,
    }));

    return {
      ...monthResult(entries, month, today),
      currentMonth,
      firstMonth: first ? monthOf(first.date.toISOString().slice(0, 10)) : null,
    };
  }

  async overview(userId: string, requestedDate?: IsoDate, scope?: readonly string[]): Promise<Overview> {
    const settings = await this.prisma.userSettings.findUnique({
      where: { userId },
      select: { timezone: true },
    });
    const date = requestedDate ?? todayIn(settings?.timezone ?? DEFAULT_TIMEZONE);
    const active = this.active(userId, scope);

    const [rows, pendingRows, recentRows] = await this.prisma.$transaction([
      this.prisma.transaction.findMany({ where: active, select: { type: true, status: true, amountCents: true, transfer: true, date: true, account: { select: { kind: true } } } }),
      this.prisma.transaction.findMany({
        where: { ...active, status: 'PENDING', date: { lte: toDbDate(addDays(date, 7)) } },
        include: transactionInclude,
      }),
      this.prisma.transaction.findMany({
        where: { ...active, date: { lte: toDbDate(date) } },
        include: transactionInclude,
        orderBy: [{ date: 'desc' }, { createdAt: 'desc' }, { id: 'desc' }],
        take: RECENT_COUNT,
      }),
    ]);

    const entries: LedgerEntry[] = rows.map((r) => ({
      type: r.type,
      status: r.status,
      amountCents: centsFromBigInt(r.amountCents),
      transfer: r.transfer,
      date: r.date.toISOString().slice(0, 10),
      card: r.account.kind === 'CREDIT_CARD',
    }));
    const monthStart = startOfMonth(date);
    const balance = balanceAt(entries, date);

    return {
      date,
      hasTransactions: entries.length > 0,
      balance,
      monthChange: balance - balanceAt(entries, addDays(monthStart, -1)),
      month: periodTotals(entries, monthStart, date),
      balanceSeries: balanceSeries(entries, date, SERIES_DAYS),
      pending: pendingByUrgency(pendingRows.map(toTransactionResponse), date),
      recent: recentRows.map(toTransactionResponse),
      week: { current: weekSummary(entries, date), previous: weekSummary(entries, addDays(date, -7)) },
    };
  }
}
