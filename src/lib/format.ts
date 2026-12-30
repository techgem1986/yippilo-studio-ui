export const usd = (n: number, digits = 2) =>
  n.toLocaleString('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: digits, maximumFractionDigits: digits });

export const compact = (n: number) => new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 }).format(n);

export const num = (n: number) => n.toLocaleString('en-US');

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export const dayShort = (iso: string) => {
  const d = new Date(iso);
  return `${MONTHS[d.getMonth()]} ${d.getDate()}`;
};

export const timeShort = (iso: string) => {
  const d = new Date(iso);
  return d.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false });
};

export const dtShort = (iso: string) => `${dayShort(iso)} · ${timeShort(iso)}`;

export const relative = (iso: string) => {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.round(diff / 60000);
  if (Math.abs(mins) < 1) return 'just now';
  if (Math.abs(mins) < 60) return mins > 0 ? `${mins}m ago` : `in ${-mins}m`;
  const hours = Math.round(mins / 60);
  if (Math.abs(hours) < 24) return hours > 0 ? `${hours}h ago` : `in ${-hours}h`;
  const days = Math.round(hours / 24);
  return days > 0 ? `${days}d ago` : `in ${-days}d`;
};

export const mmss = (totalSeconds: number) => {
  const s = Math.max(0, Math.round(totalSeconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};

export const hoursMinutes = (totalSeconds: number) => {
  const s = Math.max(0, Math.round(totalSeconds));
  return `${Math.floor(s / 60)}m ${s % 60}s`;
};

export const initials = (value: string) =>
  value
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() ?? '')
    .join('');

export const isSameDay = (a: Date, b: Date) =>
  a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

export const monthLabel = (d: Date) => `${d.toLocaleString('en-US', { month: 'long' })} ${d.getFullYear()}`;

/** Monday-first 6x7 calendar grid for a month. */
export function monthGrid(year: number, month: number): Date[] {
  const first = new Date(year, month, 1);
  const offset = (first.getDay() + 6) % 7; // Monday = 0
  const start = new Date(year, month, 1 - offset);
  return Array.from({ length: 42 }, (_, i) => new Date(start.getFullYear(), start.getMonth(), start.getDate() + i));
}

export function toLocalInput(iso: string): string {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function downloadCsv(filename: string, rows: (string | number)[][]) {
  const csv = rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function downloadJson(filename: string, value: unknown) {
  const blob = new Blob([JSON.stringify(value, null, 2)], { type: 'application/json;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

/**
 * Spend over the last `days` from negative, non-reservation transactions (absolute value).
 * Lives here rather than in a component because it reads the clock, which is impure in render.
 */
export function recentSpend(transactions: { amount: number; createdAt: string; transactionType: string }[], days = 30): number {
  const cutoff = Date.now() - days * 86_400_000;
  return Math.abs(
    transactions
      .filter((t) => t.amount < 0 && new Date(t.createdAt).getTime() > cutoff && t.transactionType !== 'RESERVE')
      .reduce((sum, t) => sum + t.amount, 0),
  );
}

/**
 * Spend between `olderDays` and `newerDays` ago, e.g. `recentSpendBetween(tx, 60, 30)` is the
 * 30-day window before the last 30 days — the comparison period for spend deltas.
 */
export function recentSpendBetween(
  transactions: { amount: number; createdAt: string; transactionType: string }[],
  olderDays: number,
  newerDays: number,
): number {
  const from = Date.now() - olderDays * 86_400_000;
  const to = Date.now() - newerDays * 86_400_000;
  return Math.abs(
    transactions
      .filter((t) => {
        const at = new Date(t.createdAt).getTime();
        return t.amount < 0 && at > from && at <= to && t.transactionType !== 'RESERVE';
      })
      .reduce((sum, t) => sum + t.amount, 0),
  );
}

/**
 * Percentage change vs a comparison period. Returns `undefined` when there is nothing to compare
 * against, so a fresh workspace never shows a made-up delta (COPY-006).
 */
export function percentDelta(current: number, previous: number): string | undefined {
  if (!Number.isFinite(current) || !Number.isFinite(previous) || previous <= 0) return undefined;
  const pct = Math.round(((current - previous) / previous) * 100);
  if (pct === 0) return '0%';
  return `${pct > 0 ? '+' : '−'}${Math.abs(pct)}%`;
}
