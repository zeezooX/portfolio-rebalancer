import { describe, expect, it } from 'vitest';

import { fmtMoney, fmtPct, fmtQty, n } from '../formatters';

describe('formatters', () => {
  describe('n', () => {
    it('returns finite numbers unchanged', () => {
      expect(n(0)).toBe(0);
      expect(n(1)).toBe(1);
      expect(n(-5)).toBe(-5);
      expect(n(3.14)).toBe(3.14);
    });

    it('returns 0 for non-finite values', () => {
      expect(n(NaN)).toBe(0);
      expect(n(Infinity)).toBe(0);
      expect(n(-Infinity)).toBe(0);
      expect(n(null)).toBe(0);
      expect(n(undefined)).toBe(0);
    });
  });

  describe('fmtMoney', () => {
    it('formats numbers with 2 decimal places', () => {
      expect(fmtMoney(100)).toBe('100.00');
      expect(fmtMoney(100.5)).toBe('100.50');
      expect(fmtMoney(100.555)).toBe('100.56');
    });

    it('handles large numbers with locale formatting', () => {
      expect(fmtMoney(1000000)).toMatch(/1,000,000\.00|1\.000\.000\.00/);
    });

    it('returns em-dash for non-finite values', () => {
      expect(fmtMoney(NaN)).toBe('—');
      expect(fmtMoney(Infinity)).toBe('—');
      expect(fmtMoney(null)).toBe('—');
    });

    it('supports custom decimal places', () => {
      expect(fmtMoney(100.123, 3)).toBe('100.123');
      expect(fmtMoney(100, 0)).toBe('100');
    });
  });

  describe('fmtQty', () => {
    it('formats quantities with up to 4 decimal places', () => {
      expect(fmtQty(100)).toBe('100');
      expect(fmtQty(100.5)).toBe('100.5');
      expect(fmtQty(100.123456)).toBe('100.1235');
    });

    it('returns em-dash for non-finite values', () => {
      expect(fmtQty(NaN)).toBe('—');
      expect(fmtQty(Infinity)).toBe('—');
    });

    it('supports custom decimal places', () => {
      expect(fmtQty(100.1234567, 6)).toBe('100.123457');
    });
  });

  describe('fmtPct', () => {
    it('formats decimals as percentages with 1 decimal place', () => {
      expect(fmtPct(0)).toBe('0.0%');
      expect(fmtPct(0.5)).toBe('50.0%');
      expect(fmtPct(1)).toBe('100.0%');
      expect(fmtPct(0.1234)).toBe('12.3%');
    });

    it('returns em-dash for non-finite values', () => {
      expect(fmtPct(NaN)).toBe('—');
      expect(fmtPct(Infinity)).toBe('—');
    });
  });
});
