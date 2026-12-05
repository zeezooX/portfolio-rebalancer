import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { useRebalancer } from '../useRebalancer';

// Mock fetch to prevent network calls during tests
global.fetch = vi.fn(() =>
  Promise.resolve({
    json: () => Promise.resolve({}),
  })
);

describe('useRebalancer', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();
    global.fetch.mockImplementation(() =>
      Promise.resolve({
        json: () => Promise.resolve({}),
      })
    );
  });

  it('uses canonical IDs for BTC, ETH, and XAUT and the highest price for other duplicate symbols', async () => {
    const coins = [
      { id: 'bitcoin', symbol: 'btc' },
      { id: 'mezo-wrapped-btc', symbol: 'btc' },
      { id: 'ethereum', symbol: 'eth' },
      { id: 'other-eth', symbol: 'eth' },
      { id: 'tether-gold', symbol: 'xaut' },
      { id: 'other-xaut', symbol: 'xaut' },
      { id: 'hlal-low', symbol: 'hlal' },
      { id: 'hlal-high', symbol: 'hlal' },
    ];
    const coinPrices = {
      bitcoin: { usd: 50000 },
      'mezo-wrapped-btc': { usd: 60000 },
      ethereum: { usd: 2500 },
      'other-eth': { usd: 3000 },
      'tether-gold': { usd: 2000 },
      'other-xaut': { usd: 3000 },
      'hlal-low': { usd: 10 },
      'hlal-high': { usd: 20 },
    };
    global.fetch.mockImplementation((url) => {
      if (url.includes('/coins/list')) {
        return Promise.resolve({ json: () => Promise.resolve(coins) });
      }
      if (url.includes('/simple/price')) {
        return Promise.resolve({ json: () => Promise.resolve(coinPrices) });
      }
      return Promise.resolve({ json: () => Promise.resolve({ rates: { EGP: 50 } }) });
    });

    const { result } = renderHook(() => useRebalancer());

    await vi.waitFor(() => {
      expect(result.current.prices.BTC).toBe(50000);
      expect(result.current.prices.ETH).toBe(2500);
      expect(result.current.prices.XAUT).toBe(2000);
      expect(result.current.prices.HLAL).toBe(20);
      expect(result.current.liveAssets).toEqual(new Set(['BTC', 'ETH', 'XAUT', 'HLAL']));
    });

    const priceRequest = global.fetch.mock.calls.find(([url]) => url.includes('/simple/price'))[0];
    expect(priceRequest).toContain('bitcoin');
    expect(priceRequest).toContain('ethereum');
    expect(priceRequest).toContain('tether-gold');
    expect(priceRequest).not.toContain('mezo-wrapped-btc');
    expect(priceRequest).not.toContain('other-eth');
    expect(priceRequest).not.toContain('other-xaut');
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
