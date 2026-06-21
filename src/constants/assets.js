export const ORDER = ['HLAL', 'XAUT', 'BTC', 'ETH', 'BWA', 'AZG', 'MTF', 'SAFE'];

export const ASSET_META = {
  HLAL: {
    name: 'Wahed FTSE USA Shariah ETF · NASDAQ',
    currency: 'USD',
    weight: 0.2,
    color: 'amber',
    feePercent: 0.01,
  },
  XAUT: {
    name: 'Tether Gold',
    currency: 'USD',
    weight: 0.1,
    color: 'yellow',
    feePercent: 0.01,
  },
  BTC: {
    name: 'Bitcoin',
    currency: 'USD',
    weight: 0.1,
    color: 'orange',
    feePercent: 0.01,
  },
  ETH: {
    name: 'Ethereum',
    currency: 'USD',
    weight: 0.05,
    color: 'violet',
    feePercent: 0.01,
  },
  BWA: {
    name: 'BWA (Thndr)',
    currency: 'EGP',
    weight: 0.15,
    color: 'emerald',
    wholeSharesOnly: true,
    feePercent: 0,
  },
  AZG: {
    name: 'AZG (Thndr)',
    currency: 'EGP',
    weight: 0.1,
    color: 'teal',
    wholeSharesOnly: true,
    feePercent: 0,
  },
  MTF: {
    name: 'MTF (Thndr)',
    currency: 'EGP',
    weight: 0.15,
    color: 'green',
    wholeSharesOnly: true,
    feePercent: 0,
  },
  SAFE: {
    name: 'Real Estate (SAFE)',
    currency: 'EGP',
    weight: 0.15,
    color: 'slate',
    isCash: true,
    feePercent: 0,
  },
};

export const USD_POOL = ORDER.filter((s) => ASSET_META[s].currency === 'USD');
export const EGP_POOL = ORDER.filter((s) => ASSET_META[s].currency === 'EGP');
