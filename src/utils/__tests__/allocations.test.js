import { describe, it, expect } from "vitest";
import { emptyHoldings, emptyPrices, computeAllocations } from "../allocations";

describe("allocations", () => {
  describe("emptyHoldings", () => {
    it("returns object with all assets initialized correctly", () => {
      const holdings = emptyHoldings();

      expect(holdings.HLAL).toEqual({ qty: 0 });
      expect(holdings.BTC).toEqual({ qty: 0 });
      expect(holdings.SAFE).toEqual({ value: 0 }); // cash asset
      expect(Object.keys(holdings).length).toBe(8);
    });
  });

  describe("emptyPrices", () => {
    it("returns object with all non-cash assets at 0", () => {
      const prices = emptyPrices();

      expect(prices.HLAL).toBe(0);
      expect(prices.BTC).toBe(0);
      expect(prices.SAFE).toBeUndefined(); // cash has no price
      expect(Object.keys(prices).length).toBe(7);
    });
  });

  describe("computeAllocations", () => {
    const createHoldings = (overrides) => ({
      HLAL: { qty: 10 },
      XAUT: { qty: 1 },
      BTC: { qty: 0.1 },
      ETH: { qty: 2 },
      BWA: { qty: 100 },
      AZG: { qty: 50 },
      MTF: { qty: 200 },
      SAFE: { value: 5000 },
      ...overrides,
    });

    const createPrices = (overrides) => ({
      HLAL: 25,
      XAUT: 2000,
      BTC: 50000,
      ETH: 3000,
      BWA: 10,
      AZG: 5,
      MTF: 8,
      ...overrides,
    });

    it("calculates current portfolio value correctly", () => {
      const holdings = createHoldings();
      const prices = createPrices();
      const egpPerUsd = 50;

      const result = computeAllocations(holdings, prices, egpPerUsd, 0);

      // HLAL: 10 * 25 = 250 USD
      // XAUT: 1 * 2000 = 2000 USD
      // BTC: 0.1 * 50000 = 5000 USD
      // ETH: 2 * 3000 = 6000 USD
      // BWA: 100 * 10 / 50 = 20 USD
      // AZG: 50 * 5 / 50 = 5 USD
      // MTF: 200 * 8 / 50 = 32 USD
      // SAFE: 5000 / 50 = 100 USD
      // Total: 13407 USD

      expect(result.globalTotalUSD).toBeCloseTo(13407, 0);
    });

    it("returns zero allocations when no contribution", () => {
      const holdings = createHoldings();
      const prices = createPrices();

      const result = computeAllocations(holdings, prices, 50, 0);

      Object.keys(result.perAsset).forEach((sym) => {
        expect(result.perAsset[sym].allocUSD).toBe(0);
      });
    });

    it("allocates contribution to underweight assets", () => {
      // Portfolio heavily underweight in BTC
      const holdings = createHoldings({ BTC: { qty: 0 } });
      const prices = createPrices();
      const contributionEGP = 50000; // 1000 USD at 50 EGP/USD

      const result = computeAllocations(holdings, prices, 50, contributionEGP);

      // BTC should receive significant allocation
      expect(result.perAsset.BTC.allocUSD).toBeGreaterThan(100);
      expect(result.perAsset.BTC.gapUSD).toBeGreaterThan(0);
    });

    it("handles empty portfolio (all zeros)", () => {
      const holdings = emptyHoldings();
      const prices = emptyPrices();
      const contributionEGP = 10000;

      const result = computeAllocations(holdings, prices, 50, contributionEGP);

      // Should allocate proportionally based on target weights
      expect(result.globalTotalUSD).toBe(0);
      expect(result.globalTotalAfter).toBeCloseTo(200, 0); // 10000 / 50
    });

    it("converts USD allocation to EGP for EGP assets", () => {
      const holdings = createHoldings();
      const prices = createPrices();
      const contributionEGP = 5000;

      const result = computeAllocations(holdings, prices, 50, contributionEGP);

      // EGP assets should have nativeAlloc in EGP
      expect(result.perAsset.BWA.nativeAlloc).toBe(
        result.perAsset.BWA.allocUSD * 50,
      );
      expect(result.perAsset.SAFE.nativeAlloc).toBe(
        result.perAsset.SAFE.allocUSD * 50,
      );

      // USD assets should have nativeAlloc equal to allocUSD
      expect(result.perAsset.BTC.nativeAlloc).toBe(
        result.perAsset.BTC.allocUSD,
      );
    });

    it("calculates quantity to buy from allocation", () => {
      const holdings = createHoldings();
      const prices = createPrices();
      const contributionEGP = 5000;

      const result = computeAllocations(holdings, prices, 50, contributionEGP);

      // BTC qty = allocUSD / price
      if (result.perAsset.BTC.allocUSD > 0) {
        expect(result.perAsset.BTC.qty).toBeCloseTo(
          result.perAsset.BTC.allocUSD / prices.BTC,
          4,
        );
      }

      // SAFE (cash) has null qty
      expect(result.perAsset.SAFE.qty).toBeNull();
    });

    it("calculates split between Binance (USD) and Thndr (EGP)", () => {
      const holdings = createHoldings();
      const prices = createPrices();
      const contributionEGP = 5000;

      const result = computeAllocations(holdings, prices, 50, contributionEGP);

      expect(result.toBinanceUSD).toBeGreaterThanOrEqual(0);
      expect(result.toBinanceEGP).toBeCloseTo(result.toBinanceUSD * 50, 1);
      expect(result.toThndrSafeEGP).toBeGreaterThanOrEqual(0);
    });

    it("handles zero exchange rate gracefully", () => {
      const holdings = createHoldings();
      const prices = createPrices();

      const result = computeAllocations(holdings, prices, 0, 5000);

      // Should not crash, should treat division by zero gracefully
      expect(result.globalTotalUSD).toBeGreaterThan(0);
    });
  });
});
