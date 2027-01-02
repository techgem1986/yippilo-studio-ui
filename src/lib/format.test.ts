import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { compact, dayShort, hoursMinutes, inInr, isSameDay, mmss, money, monthGrid, recentSpend, relative, toLocalInput } from './format';

describe('durations', () => {
  it('pads seconds to two digits', () => {
    expect(mmss(9)).toBe('0:09');
    expect(mmss(0)).toBe('0:00');
  });

  it('rolls seconds over into minutes', () => {
    expect(mmss(125)).toBe('2:05');
    expect(mmss(3599)).toBe('59:59');
  });

  it('never renders negative time', () => {
    expect(mmss(-4)).toBe('0:00');
  });

  it('formats long durations as minutes and seconds', () => {
    expect(hoursMinutes(75)).toBe('1m 15s');
    expect(hoursMinutes(120)).toBe('2m 0s');
  });
});

describe('numbers and currency', () => {
  it('formats USD with cents by default', () => {
    expect(money(1234.5)).toBe('$1,234.50');
  });

  it('supports sub-cent precision for per-image pricing', () => {
    expect(money(0.032, 'USD', 3)).toBe('$0.032');
  });

  it('switches to four decimals only for non-zero sub-cent amounts (CONSIST-005)', () => {
    expect(money(0)).toBe('$0.00');
    expect(money(0.15)).toBe('$0.15');
    expect(money(0.004)).toBe('$0.0040');
  });

  it('converts only USD amounts to INR, and only with a rate', () => {
    expect(inInr(90)(2000)).toBe('₹1,80,000.00');
    expect(inInr(90)(5, 'INR')).toBe('₹5.00');
    expect(inInr(null)(5, 'USD')).toBe('$5.00');
  });

  it('abbreviates large counts', () => {
    expect(compact(128400)).toBe('128.4K');
    expect(compact(9130)).toBe('9.1K');
  });
});

describe('dates', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-25T12:00:00Z'));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('renders short day labels', () => {
    expect(dayShort('2026-12-25T12:00:00Z')).toBe('Dec 25');
  });

  it('compares calendar days, not times', () => {
    expect(isSameDay(new Date(2026, 11, 25, 0, 1), new Date(2026, 11, 25, 23, 59))).toBe(true);
    expect(isSameDay(new Date(2026, 11, 25, 23, 59), new Date(2026, 11, 26, 0, 1))).toBe(false);
  });

  it('describes the past relatively', () => {
    expect(relative('2026-12-25T11:30:00Z')).toBe('30m ago');
    expect(relative('2026-12-25T09:00:00Z')).toBe('3h ago');
    expect(relative('2026-12-23T12:00:00Z')).toBe('2d ago');
  });

  it('describes the future relatively', () => {
    expect(relative('2026-12-25T12:45:00Z')).toBe('in 45m');
    expect(relative('2026-12-27T12:00:00Z')).toBe('in 2d');
  });

  it('builds a 42-cell Monday-first month grid', () => {
    const grid = monthGrid(2026, 11); // December 2026 starts on a Tuesday
    expect(grid).toHaveLength(42);
    expect(grid[0].getDay()).toBe(1); // Monday
    expect(dayShort(grid[0].toISOString())).toBe('Nov 30');
    expect(grid.some((d) => d.getMonth() === 11 && d.getDate() === 31)).toBe(true);
  });

  it('formats a local datetime-local input value', () => {
    expect(toLocalInput('2026-12-25T09:05:00Z')).toMatch(/^2026-12-2[56]T\d{2}:\d{2}$/);
  });
});

describe('recentSpend', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-25T12:00:00Z'));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  const tx = (amount: number, daysAgo: number, transactionType = 'DEBIT') => ({
    amount,
    transactionType,
    createdAt: new Date(Date.now() - daysAgo * 86_400_000).toISOString(),
  });

  it('sums debits inside the window and ignores credits and reservations', () => {
    const spend = recentSpend([tx(-2.5, 1), tx(-1.5, 10), tx(5, 2, 'REFUND'), tx(-9, 3, 'RESERVE'), tx(-40, 45)], 30);
    expect(spend).toBeCloseTo(4, 5);
  });

  it('is zero when only credits or out-of-window rows exist', () => {
    expect(recentSpend([tx(10, 1, 'TOPUP'), tx(-1, 60)], 30)).toBe(0);
  });
});
