export const money = (n: number, currency = 'USD', digits?: number) => {
  // One precision rule everywhere (CONSIST-005): cents by default, but sub-cent non-zero amounts
  // keep four decimals so a real charge is never rounded down to zero.
  const places = digits ?? (n !== 0 && Math.abs(n) < 0.01 ? 4 : 2);
  return n.toLocaleString(currency === 'INR' ? 'en-IN' : 'en-US', {
    style: 'currency',
    currency,
    minimumFractionDigits: places,
    maximumFractionDigits: places,
  });
};

/** Shows USD amounts in INR when the rate is known; any other currency is left as it is. */
export const inInr = (usdToInr?: number | null) => (n: number, currency?: string | null) => {
  const code = currency?.toUpperCase() ?? 'USD';
  return code === 'USD' && usdToInr ? money(n * usdToInr, 'INR') : money(n, code);
};

export const compact = (n: number) => new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 }).format(n);

export const num = (n: number) => n.toLocaleString('en-US');

const USAGE_UNITS: Record<string, string> = {
  token: 'tokens',
  image: 'images',
  character: 'characters',
  second: 'seconds',
  minute: 'minutes',
};

/** Quantities keyed by unit, e.g. `1.2K tokens, 3 images`. */
export function usageText(usage: Record<string, number>): string {
  const parts = Object.entries(usage).map(([unit, quantity]) => `${compact(quantity)} ${USAGE_UNITS[unit] ?? unit}`);
  return parts.length === 0 ? '—' : parts.join(', ');
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export const dayShort = (iso: string) => {
  const d = new Date(iso);
  return `${MONTHS[d.getMonth()]} ${d.getDate()}`;
};

const timeShort = (iso: string) => {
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
