/**
 * Transactions list filters (month, category, account) live in the URL, e.g.
 * /transactions?month=2026-10&category=others, so they survive opening a
 * transaction, editing it and coming back. Shared by server and client code.
 */

export type MonthFilter = { year: number; month: number } | 'all'; // month is 0-indexed

export interface ListFilters {
  month: MonthFilter | null; // null = not in the URL (defaults to current month)
  category: string; // 'all' or a category key
  account: string; // 'all' or an account name
}

type SearchParams = { [key: string]: string | string[] | undefined };

const first = (v: string | string[] | undefined) =>
  Array.isArray(v) ? v[0] : v;

const LIST_PATH = '/transactions';

export function parseListFilters(params: SearchParams): ListFilters {
  const monthRaw = first(params.month);
  let month: MonthFilter | null = null;

  if (monthRaw === 'all') {
    month = 'all';
  } else if (monthRaw) {
    const match = /^(\d{4})-(\d{2})$/.exec(monthRaw);
    const m = match ? Number(match[2]) : 0;
    if (match && m >= 1 && m <= 12) {
      month = { year: Number(match[1]), month: m - 1 };
    }
  }

  return {
    month,
    category: first(params.category) || 'all',
    account: first(params.account) || 'all',
  };
}

/** URL of the list for the given filters. year/month null = "All time". */
export function buildListHref(
  year: number | null,
  month: number | null,
  category: string,
  account: string,
): string {
  const params = new URLSearchParams();
  params.set(
    'month',
    year === null || month === null
      ? 'all'
      : `${year}-${String(month + 1).padStart(2, '0')}`,
  );
  if (category !== 'all') params.set('category', category);
  if (account !== 'all') params.set('account', account);
  return `${LIST_PATH}?${params.toString()}`;
}

/** Edit page URL that remembers which filtered list to return to. */
export function buildEditHref(transactionId: string, returnTo: string): string {
  const params = new URLSearchParams({
    transaction_id: transactionId,
    returnTo,
  });
  return `/transactions/edit?${params.toString()}`;
}

/** Only allow returning to the transactions list, never an arbitrary URL. */
export function sanitizeReturnTo(value: string | string[] | undefined): string {
  const v = first(value);
  if (v && (v === LIST_PATH || v.startsWith(`${LIST_PATH}?`))) return v;
  return LIST_PATH;
}
