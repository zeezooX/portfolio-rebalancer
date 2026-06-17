import { ORDER, ASSET_META, USD_POOL, EGP_POOL } from "../constants/assets";
import { n } from "./formatters";

export function emptyHoldings() {
  const h = {};
  ORDER.forEach((s) => {
    h[s] = ASSET_META[s].isCash ? { value: 0 } : { qty: 0 };
  });
  return h;
}

export function emptyPrices() {
  const p = {};
  ORDER.forEach((s) => {
    if (!ASSET_META[s].isCash) p[s] = 0;
  });
  return p;
}

export function computeAllocations(
  holdings,
  prices,
  egpPerUsd,
  contributionEGP,
  fxSpread = 0,
) {
  const effectiveRate = (egpPerUsd || 1) + (fxSpread || 0);

  const valuesUSD = {};
  ORDER.forEach((sym) => {
    const meta = ASSET_META[sym];
    const native = meta.isCash
      ? n(holdings[sym].value)
      : n(holdings[sym].qty) * n(prices[sym]);
    valuesUSD[sym] =
      meta.currency === "USD" ? native : native / (egpPerUsd || 1);
  });

  const globalTotalUSD = ORDER.reduce((acc, s) => acc + valuesUSD[s], 0);
  const globalContribUSD = n(contributionEGP) / effectiveRate;
  const globalTotalAfter = globalTotalUSD + globalContribUSD;

  const gapsUSD = {};
  ORDER.forEach((sym) => {
    const targetUSD = ASSET_META[sym].weight * globalTotalAfter;
    gapsUSD[sym] = targetUSD - valuesUSD[sym];
  });

  const positives = ORDER.map((s) => Math.max(gapsUSD[s], 0));
  const sumPos = positives.reduce((a, b) => a + b, 0);
  const weightSum = ORDER.reduce((a, s) => a + ASSET_META[s].weight, 0);

  const allocUSD = {};
  if (sumPos <= globalContribUSD) {
    ORDER.forEach((s, i) => {
      allocUSD[s] = positives[i];
    });
    const leftover = globalContribUSD - sumPos;
    ORDER.forEach((s) => {
      allocUSD[s] += leftover * (ASSET_META[s].weight / weightSum);
    });
  } else if (sumPos > 0) {
    ORDER.forEach((s, i) => {
      allocUSD[s] = globalContribUSD * (positives[i] / sumPos);
    });
  } else {
    ORDER.forEach((s) => {
      allocUSD[s] = 0;
    });
  }

  const perAsset = {};
  ORDER.forEach((sym) => {
    const meta = ASSET_META[sym];
    const nativeAlloc =
      meta.currency === "USD"
        ? allocUSD[sym]
        : allocUSD[sym] * effectiveRate;
    const qty = meta.isCash
      ? null
      : prices[sym] > 0
        ? nativeAlloc / prices[sym]
        : 0;
    perAsset[sym] = {
      allocUSD: allocUSD[sym],
      nativeAlloc,
      qty,
      currentValueUSD: valuesUSD[sym],
      currentPct: globalTotalUSD > 0 ? valuesUSD[sym] / globalTotalUSD : 0,
      gapUSD: gapsUSD[sym],
    };
  });

  const toBinanceUSD = USD_POOL.reduce((a, s) => a + allocUSD[s], 0);
  const toThndrSafeUSD = EGP_POOL.reduce((a, s) => a + allocUSD[s], 0);

  return {
    perAsset,
    globalTotalUSD,
    globalTotalAfter,
    valuesUSD,
    toBinanceUSD,
    toBinanceEGP: toBinanceUSD * effectiveRate,
    toThndrSafeEGP: toThndrSafeUSD * (egpPerUsd || 1),
  };
}
