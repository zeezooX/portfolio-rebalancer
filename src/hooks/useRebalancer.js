import { useCallback, useEffect, useRef, useState } from 'react';

import { ASSET_META, USD_POOL } from '../constants/assets';
import { DEFAULT_FX_RATE, STORAGE_KEY } from '../constants/config';
import { emptyHoldings, emptyPrices } from '../utils/allocations';

const CANONICAL_COINGECKO_IDS = {
  BTC: 'bitcoin',
  ETH: 'ethereum',
  XAUT: 'tether-gold',
};

export function useRebalancer() {
  const [ready, setReady] = useState(false);
  const [onboarded, setOnboarded] = useState(false);
  const [holdings, setHoldings] = useState(emptyHoldings());
  const [prices, setPrices] = useState(emptyPrices());
  const [egpPerUsd, setEgpPerUsd] = useState(DEFAULT_FX_RATE);
  const [fxSpread, setFxSpread] = useState(
    localStorage.getItem(STORAGE_KEY)
      ? (JSON.parse(localStorage.getItem(STORAGE_KEY)).fxSpread ?? 1.25)
      : 1.25
  );
  const [finnhubKey, setFinnhubKey] = useState(
    localStorage.getItem(STORAGE_KEY)
      ? JSON.parse(localStorage.getItem(STORAGE_KEY)).finnhubKey || ''
      : ''
  );
  const [history, setHistory] = useState([]);
  const [initialHoldingsSnapshot, setInitialHoldingsSnapshot] = useState(null);
  const [initialInvestmentEGP, setInitialInvestmentEGP] = useState(0);
  const [priceStatus, setPriceStatus] = useState('idle');
  const [fxStatus, setFxStatus] = useState('idle');
  const [lastFetched, setLastFetched] = useState(null);
  const [monthlyEGP, setMonthlyEGP] = useState(0);
  const [draft, setDraft] = useState(null);
  const [splitSummary, setSplitSummary] = useState(null);
  const [expandedMonth, setExpandedMonth] = useState(null);
  const [liveAssets, setLiveAssets] = useState(new Set());
  const [delta, setDelta] = useState(0);

  const saveTimer = useRef(null);
  const pricesRef = useRef(prices);
  const egpPerUsdRef = useRef(egpPerUsd);
  const onboardedRef = useRef(onboarded);

  useEffect(() => {
    pricesRef.current = prices;
  }, [prices]);

  useEffect(() => {
    egpPerUsdRef.current = egpPerUsd;
  }, [egpPerUsd]);

  useEffect(() => {
    onboardedRef.current = onboarded;
  }, [onboarded]);

  const refreshLivePrices = useCallback(async () => {
    setPriceStatus('loading');
    const newLiveAssets = new Set();
    const coinGeckoCandidates = Object.fromEntries(
      Object.entries(CANONICAL_COINGECKO_IDS).map(([sym, id]) => [sym, [id]])
    );
    for (const sym of USD_POOL.filter((symbol) => !CANONICAL_COINGECKO_IDS[symbol])) {
      try {
        const res = await fetch(
          `https://api.coingecko.com/api/v3/search?query=${encodeURIComponent(sym)}`
        );
        if (!res.ok) {
          throw new Error(`CoinGecko search request failed with status ${res.status}`);
        }
        const data = await res.json();
        coinGeckoCandidates[sym] = [
          ...new Set(
            (data.coins ?? [])
              .filter((coin) => coin.symbol?.toUpperCase() === sym)
              .map((coin) => coin.id)
          ),
        ];
      } catch (e) {
        console.error(`Failed to search CoinGecko candidates for ${sym}:`, e);
      }
    }

    try {
      const coinGeckoIdToSymbol = new Map();
      Object.entries(coinGeckoCandidates).forEach(([sym, ids]) => {
        ids.forEach((id) => coinGeckoIdToSymbol.set(id, sym));
      });
      const coinGeckoIds = [...coinGeckoIdToSymbol.keys()];
      const newPrices = {};
      for (let i = 0; i < coinGeckoIds.length; i += 100) {
        const ids = coinGeckoIds.slice(i, i + 100);
        const res = await fetch(
          `https://api.coingecko.com/api/v3/simple/price?ids=${ids.join(',')}&vs_currencies=usd`
        );
        if (!res.ok) {
          throw new Error(`CoinGecko price request failed with status ${res.status}`);
        }
        const data = await res.json();
        ids.forEach((id) => {
          const sym = coinGeckoIdToSymbol.get(id);
          const price = data[id]?.usd;
          if (price > 0 && (newPrices[sym] === undefined || price > newPrices[sym])) {
            newPrices[sym] = price;
          }
        });
      }
      setPrices((p) => ({
        ...p,
        ...newPrices,
      }));
      setPriceStatus('live');
      setLastFetched(new Date());
      Object.keys(newPrices).forEach((sym) => {
        newLiveAssets.add(sym);
      });
    } catch (e) {
      setPriceStatus('error');
      console.error('Failed to fetch live prices:', e);
    }

    if (finnhubKey) {
      const remainingAssets = USD_POOL.filter((sym) => !newLiveAssets.has(sym));

      for (const sym of remainingAssets) {
        try {
          const r2 = await fetch(
            `https://finnhub.io/api/v1/quote?symbol=${sym}&token=${finnhubKey}`
          );
          const d2 = await r2.json();
          if (d2?.c) {
            setPrices((p) => ({ ...p, [sym]: d2.c }));
            newLiveAssets.add(sym);
          }
        } catch (e) {
          console.error(`Failed to fetch ${sym} price:`, e);
        }
      }
    }
    setLiveAssets(newLiveAssets);
  }, [finnhubKey]);

  const refreshFx = useCallback(async () => {
    setFxStatus('loading');
    try {
      const res = await fetch('https://open.er-api.com/v6/latest/USD');
      const data = await res.json();
      if (data?.rates?.EGP) {
        setEgpPerUsd(data.rates.EGP);
        setFxStatus('live');
      } else {
        setFxStatus('error');
      }
    } catch (e) {
      setFxStatus('error');
      console.error('Failed to fetch FX rate:', e);
    }
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const res = localStorage.getItem(STORAGE_KEY);
        if (res) {
          const saved = JSON.parse(res);
          setHoldings(saved.holdings || emptyHoldings());
          setPrices(saved.prices || emptyPrices());
          setEgpPerUsd(saved.egpPerUsd || DEFAULT_FX_RATE);
          setFxSpread(saved.fxSpread ?? 1);
          setHistory(saved.history || []);
          setInitialHoldingsSnapshot(saved.initialHoldingsSnapshot || null);
          setInitialInvestmentEGP(saved.initialInvestmentEGP || 0);
          setDelta(saved.delta ?? 0);
          setOnboarded(!!saved.onboarded);
        }
      } catch (e) {
        console.error('Failed to load saved state:', e);
      }
      refreshLivePrices();
      refreshFx();
      setReady(true);
    })();
  }, [refreshLivePrices, refreshFx]);

  const persist = useCallback((next) => {
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(async () => {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch (e) {
        console.error('Failed to persist state:', e);
      }
    }, 500);
  }, []);

  useEffect(() => {
    if (!ready) return;
    persist({
      holdings,
      prices,
      egpPerUsd,
      fxSpread,
      finnhubKey,
      history,
      onboarded,
      initialHoldingsSnapshot,
      initialInvestmentEGP,
      delta,
    });
  }, [
    holdings,
    prices,
    egpPerUsd,
    fxSpread,
    finnhubKey,
    history,
    onboarded,
    initialHoldingsSnapshot,
    initialInvestmentEGP,
    delta,
    ready,
    persist,
  ]);

  const setQty = useCallback((sym, qty) => {
    setHoldings((h) => {
      const oldQty = h[sym]?.qty ?? 0;
      const deltaQty = qty - oldQty;

      // Track manual quantity adjustments after onboarding so profit/loss stays accurate
      if (onboardedRef.current && deltaQty !== 0) {
        const price = pricesRef.current[sym] ?? 0;
        const meta = ASSET_META[sym];
        const valueChangeNative = deltaQty * price;
        const valueChangeEGP =
          meta?.currency === 'USD' ? valueChangeNative * (egpPerUsdRef.current || 1) : valueChangeNative;
        setDelta((d) => (d ?? 0) + valueChangeEGP);
      }

      return { ...h, [sym]: { ...h[sym], qty } };
    });
  }, []);

  const setCashValue = useCallback((sym, value) => {
    setHoldings((h) => {
      const oldValue = h[sym]?.value ?? 0;
      const deltaValue = value - oldValue;

      // Track manual cash balance adjustments after onboarding so profit/loss stays accurate
      if (onboardedRef.current && deltaValue !== 0) {
        setDelta((d) => (d ?? 0) + deltaValue);
      }

      return { ...h, [sym]: { ...h[sym], value } };
    });
  }, []);

  const setPrice = useCallback((sym, price) => {
    setPrices((p) => ({ ...p, [sym]: price }));
  }, []);

  const applyMonth = useCallback((monthlyEGP, draft, holdings, prices, egpPerUsd, options = {}) => {
    if (!draft) return;
    const { buyPrices = {}, feePercents = {} } = options;
    const nextHoldings = { ...holdings };
    const netAllocation = {};

    Object.keys(draft).forEach((sym) => {
      const amount = Number.isFinite(draft[sym]) ? draft[sym] : 0;
      const meta = ASSET_META[sym];
      const feePct = Number.isFinite(feePercents[sym]) ? feePercents[sym] : (meta?.feePercent ?? 0);
      const netAmount = amount * (1 - feePct / 100);
      netAllocation[sym] = netAmount;

      if (meta?.isCash) {
        nextHoldings[sym] = {
          value: Number.isFinite(holdings[sym].value) ? holdings[sym].value + netAmount : netAmount,
        };
      } else {
        const purchasePrice = Number.isFinite(buyPrices[sym])
          ? buyPrices[sym]
          : Number.isFinite(prices[sym])
            ? prices[sym]
            : 0;
        let qtyBought = purchasePrice > 0 ? netAmount / purchasePrice : 0;
        // Thndr (EGP) assets can't be bought in fractional shares.
        if (meta?.wholeSharesOnly) {
          qtyBought = Math.floor(qtyBought);
        }
        nextHoldings[sym] = {
          qty: Number.isFinite(holdings[sym].qty) ? holdings[sym].qty + qtyBought : qtyBought,
        };
      }
    });

    setHoldings(nextHoldings);
    setHistory((h) => [
      {
        date: new Date().toISOString(),
        monthlyEGP,
        egpPerUsd,
        prices: { ...prices, ...buyPrices },
        allocation: netAllocation,
        holdingsSnapshot: { ...nextHoldings },
      },
      ...h,
    ]);
    setDraft(null);
    setMonthlyEGP(0);
    return nextHoldings;
  }, []);

  const resetAll = useCallback(() => {
    setHoldings(emptyHoldings());
    setPrices(emptyPrices());
    setHistory([]);
    setOnboarded(false);
    setDraft(null);
    setInitialHoldingsSnapshot(null);
    setInitialInvestmentEGP(0);
    setDelta(0);
    setFxSpread(1);
  }, []);

  const exportData = useCallback(() => {
    const data = {
      holdings,
      prices,
      egpPerUsd,
      fxSpread,
      finnhubKey,
      history,
      initialHoldingsSnapshot,
      initialInvestmentEGP,
      delta,
      onboarded,
      exportedAt: new Date().toISOString(),
      version: '1.0',
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `portfolio-rebalancer-${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, [
    holdings,
    prices,
    egpPerUsd,
    fxSpread,
    finnhubKey,
    history,
    initialHoldingsSnapshot,
    initialInvestmentEGP,
    delta,
    onboarded,
  ]);

  const importData = useCallback((file) => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        try {
          const data = JSON.parse(e.target.result);
          // Validate required fields
          if (!data.holdings || !data.prices) {
            reject(new Error('Invalid file format: missing holdings or prices'));
            return;
          }
          // Import data
          setHoldings(data.holdings || emptyHoldings());
          setPrices(data.prices || emptyPrices());
          setEgpPerUsd(data.egpPerUsd || DEFAULT_FX_RATE);
          setFxSpread(data.fxSpread ?? 1);
          setFinnhubKey(data.finnhubKey || '');
          setHistory(data.history || []);
          setInitialHoldingsSnapshot(data.initialHoldingsSnapshot || null);
          setInitialInvestmentEGP(data.initialInvestmentEGP || 0);
          setDelta(data.delta ?? 0);
          setOnboarded(!!data.onboarded);
          resolve({ success: true, message: 'Data imported successfully' });
        } catch (err) {
          reject(new Error(`Failed to parse file: ${err.message}`));
        }
      };
      reader.onerror = () => reject(new Error('Failed to read file'));
      reader.readAsText(file);
    });
  }, []);

  return {
    ready,
    onboarded,
    setOnboarded,
    holdings,
    prices,
    egpPerUsd,
    fxSpread,
    finnhubKey,
    history,
    initialHoldingsSnapshot,
    initialInvestmentEGP,
    delta,
    priceStatus,
    fxStatus,
    lastFetched,
    monthlyEGP,
    draft,
    splitSummary,
    expandedMonth,
    setQty,
    setCashValue,
    setPrice,
    setEgpPerUsd,
    setFxSpread,
    setFinnhubKey,
    setMonthlyEGP,
    setDraft,
    setSplitSummary,
    setExpandedMonth,
    setInitialHoldingsSnapshot,
    setInitialInvestmentEGP,
    refreshLivePrices,
    refreshFx,
    persist,
    applyMonth,
    resetAll,
    exportData,
    importData,
    liveAssets,
    setLiveAssets,
  };
}
