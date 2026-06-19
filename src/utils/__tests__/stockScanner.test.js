import { describe, expect, it } from 'vitest';

import { _internal } from '../stockScanner';

const { parseTickerPriceFromText, KNOWN_TICKERS } = _internal;

describe('parseTickerPriceFromText', () => {
  it('should extract ticker/price pairs from OCR text', () => {
    const text = `
      Markets View All
      AZG EGP23.83552
      Azimut Gold Fund 25.28%
      BWA 1.95506
      Beltone Wafra Fund 77.31%
      MTF EGP 205.39247
      Misr Takaful Fund 19.00%
    `;

    const results = parseTickerPriceFromText(text);

    expect(results).toHaveLength(3);
    expect(results[0]).toMatchObject({ ticker: 'AZG', price: 23.83552 });
    expect(results[1]).toMatchObject({ ticker: 'BWA', price: 1.95506 });
    expect(results[2]).toMatchObject({ ticker: 'MTF', price: 205.39247 });
  });

  it('should handle prices without currency prefix', () => {
    const text = `
      BWA 1.95506
      AZG 23.83552
    `;

    const results = parseTickerPriceFromText(text);

    expect(results).toHaveLength(2);
    expect(results[0]).toMatchObject({ ticker: 'BWA', price: 1.95506 });
    expect(results[1]).toMatchObject({ ticker: 'AZG', price: 23.83552 });
  });

  it('should handle prices with currency prefix', () => {
    const text = `
      AZG EGP23.83552
      MTF USD 205.39247
    `;

    const results = parseTickerPriceFromText(text);

    expect(results).toHaveLength(2);
    expect(results[0]).toMatchObject({ ticker: 'AZG', price: 23.83552 });
    expect(results[1]).toMatchObject({ ticker: 'MTF', price: 205.39247 });
  });

  it('should skip lines with fund names and navigation text', () => {
    const text = `
      Markets View All
      Favorites News Rumbles
      Home Wallet Explore Feed
      Azimut Gold Fund 25.28%
      Beltone Wafra Fund 77.31%
      AZG EGP23.83552
      BWA 1.95506
    `;

    const results = parseTickerPriceFromText(text);

    // Should only match actual ticker/price pairs, not fund names
    expect(results).toHaveLength(2);
    expect(results.map((r) => r.ticker)).toEqual(['AZG', 'BWA']);
  });

  it('should handle OCR misreads (MTE instead of MTF)', () => {
    const text = `
      AZG EGP23.83552
      BWA 1.95506
      MTE EGP 205.39247
    `;

    const results = parseTickerPriceFromText(text);

    // MTE is not in known tickers but matches the 2-5 char pattern
    expect(results).toHaveLength(3);
    expect(results.map((r) => r.ticker)).toEqual(['AZG', 'BWA', 'MTE']);
  });

  it('should reject tickers that are too long', () => {
    const text = `
      FUNDNAME 23.83552
      AZG 23.83552
    `;

    const results = parseTickerPriceFromText(text);

    expect(results).toHaveLength(1);
    expect(results[0].ticker).toBe('AZG');
  });

  it('should handle prices with commas', () => {
    const text = `
      AZG EGP1,234.5678
      BWA 1,000.12345
    `;

    const results = parseTickerPriceFromText(text);

    expect(results).toHaveLength(2);
    expect(results[0].price).toBe(1234.5678);
    expect(results[1].price).toBe(1000.12345);
  });

  it('should skip percentage values', () => {
    const text = `
      AZG 25.28%
      BWA 1.95506
    `;

    const results = parseTickerPriceFromText(text);

    // AZG line has percentage, not price - should be skipped
    expect(results).toHaveLength(1);
    expect(results[0].ticker).toBe('BWA');
  });
});

describe('KNOWN_TICKERS', () => {
  it('should contain expected Egyptian fund tickers', () => {
    expect(KNOWN_TICKERS.has('AZG')).toBe(true);
    expect(KNOWN_TICKERS.has('BWA')).toBe(true);
    expect(KNOWN_TICKERS.has('MTF')).toBe(true);
  });
});
