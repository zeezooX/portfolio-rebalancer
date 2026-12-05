import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useRebalancer } from '../useRebalancer';

// Mock fetch to prevent network calls during tests
global.fetch = vi.fn(() =>
  Promise.resolve({
    ok: true,
    json: () => Promise.resolve({}),
  })
);

describe('useRebalancer', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
    global.fetch.mockImplementation(() =>
      Promise.resolve({
        ok: true,
        json: () => Promise.resolve({}),
      })
    );
  });

  it('uses canonical IDs for BTC, ETH, and XAUT and the highest price for other duplicate symbols', async () => {
    const coinPrices = {
      bitcoin: { usd: 50000 },
      ethereum: { usd: 2500 },
      'tether-gold': { usd: 2000 },
      'hlal-low': { usd: 10 },
      'hlal-high': { usd: 20 },
    };
    global.fetch.mockImplementation((url) => {
      if (url.includes('/search?query=HLAL')) {
        return Promise.resolve({
          ok: true,
          json: () =>
            Promise.resolve({
              coins: [
                { id: 'hlal-low', symbol: 'hlal' },
                { id: 'not-hlal', symbol: 'other' },
                { id: 'hlal-high', symbol: 'HLAL' },
              ],
            }),
        });
      }
      if (url.includes('/simple/price')) {
        return Promise.resolve({ ok: true, json: () => Promise.resolve(coinPrices) });
      }
      return Promise.resolve({ ok: true, json: () => Promise.resolve({ rates: { EGP: 50 } }) });
    });

    const { result } = renderHook(() => useRebalancer());

    await vi.waitFor(() => {
      expect(result.current.prices.BTC).toBe(50000);
      expect(result.current.prices.ETH).toBe(2500);
      expect(result.current.prices.XAUT).toBe(2000);
      expect(result.current.prices.HLAL).toBe(20);
      expect(result.current.liveAssets).toEqual(new Set(['BTC', 'ETH', 'XAUT', 'HLAL']));
    });

    const requestUrls = global.fetch.mock.calls.map(([url]) => url);
    expect(requestUrls.some((url) => url.includes('/coins/list'))).toBe(false);
    expect(requestUrls.some((url) => url.includes('/search?query=HLAL'))).toBe(true);
    const priceRequest = requestUrls.find((url) => url.includes('/simple/price'));
    expect(priceRequest).toContain('bitcoin');
    expect(priceRequest).toContain('ethereum');
    expect(priceRequest).toContain('tether-gold');
    expect(priceRequest).toContain('hlal-low');
    expect(priceRequest).toContain('hlal-high');
    expect(priceRequest).not.toContain('not-hlal');
  });

  it('still fetches canonical prices if searching noncanonical assets is rate-limited', async () => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    global.fetch.mockImplementation((url) => {
      if (url.includes('/search?query=HLAL')) {
        return Promise.resolve({ ok: false, status: 429, json: () => Promise.resolve({}) });
      }
      if (url.includes('/simple/price')) {
        return Promise.resolve({
          ok: true,
          json: () =>
            Promise.resolve({
              bitcoin: { usd: 50000 },
              ethereum: { usd: 2500 },
              'tether-gold': { usd: 2000 },
            }),
        });
      }
      return Promise.resolve({ ok: true, json: () => Promise.resolve({ rates: { EGP: 50 } }) });
    });

    const { result } = renderHook(() => useRebalancer());

    await vi.waitFor(() => {
      expect(result.current.prices.BTC).toBe(50000);
      expect(result.current.prices.ETH).toBe(2500);
      expect(result.current.prices.XAUT).toBe(2000);
      expect(result.current.liveAssets).toEqual(new Set(['BTC', 'ETH', 'XAUT']));
    });
    expect(consoleError).toHaveBeenCalledWith(
      'Failed to search CoinGecko candidates for HLAL:',
      expect.any(Error)
    );
    consoleError.mockRestore();
  });

  it('initializes with empty holdings and default values', async () => {
    const { result } = renderHook(() => useRebalancer());

    // Wait for ready state
    await vi.waitFor(() => expect(result.current.ready).toBe(true), {
      timeout: 1000,
    });

    expect(result.current.holdings.SAFE).toEqual({ value: 0 });
    expect(result.current.holdings.BTC).toEqual({ qty: 0 });
    expect(result.current.egpPerUsd).toBe(48);
    expect(result.current.onboarded).toBe(false);
  });

  it('loads saved state from localStorage', async () => {
    const savedState = {
      holdings: {
        HLAL: { qty: 10 },
        BTC: { qty: 0.5 },
        SAFE: { value: 10000 },
      },
      prices: { BTC: 50000 },
      egpPerUsd: 50,
      finnhubKey: 'test-key',
      history: [{ date: '2024-01-01', monthlyEGP: 5000 }],
      onboarded: true,
    };
    localStorage.setItem('rebalancer-state-v1', JSON.stringify(savedState));

    const { result } = renderHook(() => useRebalancer());

    await vi.waitFor(() => expect(result.current.ready).toBe(true), {
      timeout: 1000,
    });

    expect(result.current.holdings.BTC).toEqual({ qty: 0.5 });
    expect(result.current.egpPerUsd).toBe(50);
    expect(result.current.onboarded).toBe(true);
    expect(result.current.history.length).toBe(1);
  });

  it('persists state to localStorage with debounce', async () => {
    vi.useFakeTimers();
    const { result } = renderHook(() => useRebalancer());

    await vi.waitFor(() => expect(result.current.ready).toBe(true), {
      timeout: 1000,
    });

    act(() => {
      result.current.setOnboarded(true);
    });

    // Fast-forward debounce timer
    act(() => {
      vi.advanceTimersByTime(600);
    });

    await vi.waitFor(() => {
      const saved = JSON.parse(localStorage.getItem('rebalancer-state-v1'));
      expect(saved.onboarded).toBe(true);
    });

    vi.useRealTimers();
  });

  describe('setQty', () => {
    it('updates quantity for an asset', async () => {
      const { result } = renderHook(() => useRebalancer());

      await vi.waitFor(() => expect(result.current.ready).toBe(true), {
        timeout: 1000,
      });

      act(() => {
        result.current.setQty('BTC', 1.5);
      });

      expect(result.current.holdings.BTC.qty).toBe(1.5);
    });
  });

  describe('setCashValue', () => {
    it('updates cash value for SAFE asset', async () => {
      const { result } = renderHook(() => useRebalancer());

      await vi.waitFor(() => expect(result.current.ready).toBe(true), {
        timeout: 1000,
      });

      act(() => {
        result.current.setCashValue('SAFE', 15000);
      });

      expect(result.current.holdings.SAFE.value).toBe(15000);
    });
  });

  describe('setPrice', () => {
    it('updates price for an asset', async () => {
      const { result } = renderHook(() => useRebalancer());

      await vi.waitFor(() => expect(result.current.ready).toBe(true), {
        timeout: 1000,
      });

      act(() => {
        result.current.setPrice('BTC', 55000);
      });

      expect(result.current.prices.BTC).toBe(55000);
    });
  });

  describe('resetAll', () => {
    it('clears all state to initial values', async () => {
      localStorage.setItem(
        'rebalancer-state-v1',
        JSON.stringify({
          holdings: { BTC: { qty: 1 } },
          onboarded: true,
          history: [{ date: '2024-01-01' }],
        })
      );

      const { result } = renderHook(() => useRebalancer());

      await vi.waitFor(() => expect(result.current.ready).toBe(true), {
        timeout: 1000,
      });
      expect(result.current.onboarded).toBe(true);

      act(() => {
        result.current.resetAll();
      });

      expect(result.current.holdings.BTC).toEqual({ qty: 0 });
      expect(result.current.onboarded).toBe(false);
      expect(result.current.history.length).toBe(0);
    });
  });

  describe('applyMonth', () => {
    it('updates holdings based on allocation', async () => {
      const { result } = renderHook(() => useRebalancer());

      await vi.waitFor(() => expect(result.current.ready).toBe(true), {
        timeout: 1000,
      });

      const holdings = {
        BTC: { qty: 0.1 },
        SAFE: { value: 5000 },
      };
      const prices = { BTC: 50000 };
      const draft = { BTC: 5000, SAFE: 5000 };

      act(() => {
        result.current.applyMonth(10000, draft, holdings, prices, 50);
      });

      // BTC: 0.1 + ((5000 / 50000) * (1 - 0.0001)) = 0.19999
      expect(result.current.holdings.BTC.qty).toBe(0.19999);
      // SAFE: 5000 + 5000 = 10000
      expect(result.current.holdings.SAFE.value).toBe(10000);
    });

    it('adds entry to history', async () => {
      const { result } = renderHook(() => useRebalancer());

      await vi.waitFor(() => expect(result.current.ready).toBe(true), {
        timeout: 1000,
      });

      const holdings = { BTC: { qty: 0.1 }, SAFE: { value: 5000 } };
      const prices = { BTC: 50000 };
      const draft = { BTC: 5000, SAFE: 5000 };

      act(() => {
        result.current.applyMonth(10000, draft, holdings, prices, 50);
      });

      expect(result.current.history.length).toBe(1);
      expect(result.current.history[0].monthlyEGP).toBe(10000);
      expect(result.current.draft).toBeNull();
      expect(result.current.monthlyEGP).toBe(0);
    });
  });
});
