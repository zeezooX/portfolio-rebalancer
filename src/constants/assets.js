export const ORDER = [
  "HLAL",
  "XAUT",
  "BTC",
  "ETH",
  "BWA",
  "AZG",
  "MTF",
  "SAFE",
];

export const ASSET_META = {
  HLAL: {
    name: "Wahed FTSE USA Shariah ETF · NASDAQ",
    currency: "USD",
    weight: 0.2,
    color: "amber",
    live: false,
    liveWithKey: true,
  },
  XAUT: {
    name: "Tether Gold",
    currency: "USD",
    weight: 0.1,
    color: "yellow",
    live: true,
    geckoId: "tether-gold",
  },
  BTC: {
    name: "Bitcoin",
    currency: "USD",
    weight: 0.1,
    color: "orange",
    live: true,
    geckoId: "bitcoin",
  },
  ETH: {
    name: "Ethereum",
    currency: "USD",
    weight: 0.05,
    color: "violet",
    live: true,
    geckoId: "ethereum",
  },
  BWA: {
    name: "BWA (Thndr)",
    currency: "EGP",
    weight: 0.15,
    color: "emerald",
    live: false,
  },
  AZG: {
    name: "AZG (Thndr)",
    currency: "EGP",
    weight: 0.1,
    color: "teal",
    live: false,
  },
  MTF: {
    name: "MTF (Thndr)",
    currency: "EGP",
    weight: 0.15,
    color: "green",
    live: false,
  },
  SAFE: {
    name: "Real Estate (SAFE)",
    currency: "EGP",
    weight: 0.15,
    color: "slate",
    live: false,
    isCash: true,
  },
};

export const USD_POOL = ORDER.filter((s) => ASSET_META[s].currency === "USD");
export const EGP_POOL = ORDER.filter((s) => ASSET_META[s].currency === "EGP");
