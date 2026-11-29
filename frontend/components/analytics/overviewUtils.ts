import { Transaction } from '@/components/transactions/consts';

export type Granularity = 'month' | 'week';

export interface PeriodStats {
  key: string; // 'YYYY-MM' for months, 'YYYY-MM-DD' (the Monday) for weeks
  label: string; // short, for the chart axis
  longLabel: string; // for tooltips and the table
  spent: number;
  income: number;
  net: number;
  count: number;
}

export interface OverviewStats {
  periods: PeriodStats[]; // oldest → newest, with empty periods included
  totalSpent: number;
  totalIncome: number;
  avgSpent: number; // per period
  avgIncome: number; // per period
  highestSpend: PeriodStats | null;
  transactionCount: number;
}

/** Converts an amount in `currency` into the display currency. */
export type Converter = (amount: number, currency: string) => number;

const pad = (n: number) => String(n).padStart(2, '0');

/** Start of the month, or the Monday of the week, in local time. */
export function startOfPeriod(d: Date, g: Granularity): Date {
  if (g === 'month') return new Date(d.getFullYear(), d.getMonth(), 1);
  const daysSinceMonday = (d.getDay() + 6) % 7;
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() - daysSinceMonday);
}

function nextPeriod(start: Date, g: Granularity): Date {
  return g === 'month'
    ? new Date(start.getFullYear(), start.getMonth() + 1, 1)
    : new Date(start.getFullYear(), start.getMonth(), start.getDate() + 7);
}

export function periodKey(start: Date, g: Granularity): string {
  const ym = `${start.getFullYear()}-${pad(start.getMonth() + 1)}`;
  return g === 'month' ? ym : `${ym}-${pad(start.getDate())}`;
}

function periodLabels(start: Date, g: Granularity) {
  if (g === 'month') {
    const month = start.toLocaleDateString('en-US', { month: 'short' });
    return {
      label: `${month} '${String(start.getFullYear()).slice(2)}`,
      longLabel: start.toLocaleDateString('en-US', {
        month: 'long',
        year: 'numeric',
      }),
    };
  }
  return {
    label: start.toLocaleDateString('en-GB', {
      day: 'numeric',
      month: 'short',
    }),
    longLabel: `Week of ${start.toLocaleDateString('en-GB', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    })}`,
  };
}

// Guards against a stray far-past date producing a huge loop.
const MAX_PERIODS = 2000;

/**
 * Buckets transactions into consecutive months or weeks, from the period of
 * the earliest matching transaction up to the current period. Empty periods
 * are kept so averages reflect real time, not just active periods.
 */
export function computeOverview(
  transactions: Transaction[],
  granularity: Granularity,
  category: string, // 'all' or a category key
  convert: Converter,
  now: Date = new Date(),
): OverviewStats {
  const matching = transactions.filter(
    (tx) =>
      (category === 'all' || tx.category === category) &&
      !Number.isNaN(new Date(tx.datetime).getTime()),
  );

  const empty: OverviewStats = {
    periods: [],
    totalSpent: 0,
    totalIncome: 0,
    avgSpent: 0,
    avgIncome: 0,
    highestSpend: null,
    transactionCount: 0,
  };
  if (matching.length === 0) return empty;

  const times = matching.map((tx) => new Date(tx.datetime).getTime());
  const first = startOfPeriod(new Date(Math.min(...times)), granularity);
  const last = startOfPeriod(
    new Date(Math.max(now.getTime(), ...times)),
    granularity,
  );

  const byKey = new Map<string, PeriodStats>();
  const periods: PeriodStats[] = [];
  for (
    let start = first;
    start.getTime() <= last.getTime() && periods.length < MAX_PERIODS;
    start = nextPeriod(start, granularity)
  ) {
    const key = periodKey(start, granularity);
    const p: PeriodStats = {
      key,
      ...periodLabels(start, granularity),
      spent: 0,
      income: 0,
      net: 0,
      count: 0,
    };
    byKey.set(key, p);
    periods.push(p);
  }

  for (const tx of matching) {
    const key = periodKey(
      startOfPeriod(new Date(tx.datetime), granularity),
      granularity,
    );
    const p = byKey.get(key);
    if (!p) continue;
    const amount = convert(tx.amount, tx.currency);
    if (tx.type === 'income') p.income += amount;
    else p.spent += amount;
    p.count++;
  }

  let totalSpent = 0;
  let totalIncome = 0;
  let highestSpend: PeriodStats | null = null;
  for (const p of periods) {
    p.net = p.income - p.spent;
    totalSpent += p.spent;
    totalIncome += p.income;
    if (p.spent > 0 && (!highestSpend || p.spent > highestSpend.spent)) {
      highestSpend = p;
    }
  }

  return {
    periods,
    totalSpent,
    totalIncome,
    avgSpent: totalSpent / periods.length,
    avgIncome: totalIncome / periods.length,
    highestSpend,
    transactionCount: matching.length,
  };
}
