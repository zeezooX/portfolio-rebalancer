import { useCallback, useState } from 'react';

import {
  AlertCircle,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Download,
  RefreshCw,
  Trash2,
  Upload,
} from 'lucide-react';

import { AllocationTable } from './components/AllocationTable';
import { FinalizePurchase } from './components/FinalizePurchase';
import { NumField } from './components/NumField';
import { Onboarding } from './components/Onboarding';
import { OverallROISection } from './components/OverallROISection';
import { Pill } from './components/Pill';
import { PoolCard } from './components/PoolCard';
import { ReviewScannedPricesModal } from './components/ReviewScannedPricesModal';
import { StockScannerModal } from './components/StockScannerModal';
import { ASSET_META, EGP_POOL, ORDER, USD_POOL } from './constants/assets';
import { useRebalancer } from './hooks/useRebalancer';
import { computeAllocations } from './utils/allocations';
import { fmtMoney, fmtPct, n } from './utils/formatters';
import { groupHistoryByMonth } from './utils/historyGrouping';
import { calculateROIForMonth } from './utils/roi';

export default function App() {
  const {
    ready,
    onboarded,
    setOnboarded,
    holdings,
    prices,
    egpPerUsd,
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
    setFinnhubKey,
    setMonthlyEGP,
    setDraft,
    setSplitSummary,
    setExpandedMonth,
    setInitialHoldingsSnapshot,
    setInitialInvestmentEGP,
    setFxSpread,
    fxSpread,
    refreshLivePrices,
    refreshFx,
    applyMonth,
    resetAll,
    exportData,
    importData,
    liveAssets,
  } = useRebalancer();

  const [tab, setTab] = useState('holdings');
  const [importStatus, setImportStatus] = useState(null);

  // Stock scanner state
  const [scannerOpen, setScannerOpen] = useState(false);
  const [scannedPrices, setScannedPrices] = useState([]);
  const [reviewStep, setReviewStep] = useState(null);

  // Which assets this month's contribution may be allocated to.
  // A symbol is treated as selected unless explicitly set to `false`.
  const [selectedAssets, setSelectedAssets] = useState({});
  const isAssetSelected = useCallback((sym) => selectedAssets[sym] !== false, [selectedAssets]);
  const toggleAsset = useCallback((sym) => {
    setSelectedAssets((sel) => ({ ...sel, [sym]: sel[sym] === false ? true : false }));
  }, []);

  // Finalize-purchase step: custom buy prices + fees, applied on confirm.
  const [finalizing, setFinalizing] = useState(false);
  const [buyPrices, setBuyPrices] = useState({});
  const [assetFees, setAssetFees] = useState({});

  const isLive = useCallback(
    (sym) => {
      return liveAssets.has(sym);
    },
    [liveAssets]
  );

  const handleScanResults = useCallback(
    (results) => {
      // Map scanned results to price updates for EGP assets
      const priceUpdates = results.map((r) => ({
        ticker: r.ticker,
        price: r.price,
        currentPrice: prices[r.ticker] || 0,
      }));
      setScannedPrices(priceUpdates);
      setReviewStep('review');
    },
    [prices]
  );

  const handleApplyScannedPrices = useCallback(
    (finalPrices) => {
      // Update prices for each scanned ticker
      finalPrices.forEach(({ ticker, price }) => {
        if (ticker && price > 0) {
          setPrice(ticker, price);
        }
      });
      setScannedPrices([]);
      setReviewStep(null);
      setScannerOpen(false);
    },
    [scannedPrices, setPrice]
  );

  const handleUpdateScannedPrice = useCallback((ticker, newPrice) => {
    setScannedPrices((prev) =>
      prev.map((p) => (p.ticker === ticker ? { ...p, price: newPrice } : p))
    );
  }, []);

  const calc = computeAllocations(holdings, prices, egpPerUsd, 0, 0);

  // Capture initial investment value when onboarding completes
  const captureInitialInvestment = useCallback(() => {
    if (!initialHoldingsSnapshot) {
      // Calculate initial investment value from current holdings at current prices
      let initialEGP = 0;
      ORDER.forEach((sym) => {
        const holding = holdings[sym];
        const price = prices[sym];
        if (!holding) return;

        const nativeValue = ASSET_META[sym].isCash
          ? Number(holding.value) || 0
          : (Number(holding.qty) || 0) * (Number(price) || 0);

        const valueInEGP =
          ASSET_META[sym].currency === 'USD' ? nativeValue * egpPerUsd : nativeValue;

        initialEGP += valueInEGP;
      });

      setInitialHoldingsSnapshot(JSON.parse(JSON.stringify(holdings)));
      setInitialInvestmentEGP(initialEGP);
    }
    setOnboarded(true);
  }, [
    holdings,
    prices,
    egpPerUsd,
    initialHoldingsSnapshot,
    setOnboarded,
    setInitialHoldingsSnapshot,
    setInitialInvestmentEGP,
  ]);

  function buildDraft() {
    const result = computeAllocations(
      holdings,
      prices,
      egpPerUsd,
      monthlyEGP,
      fxSpread,
      selectedAssets
    );
    const d = {};
    ORDER.forEach((sym) => {
      d[sym] = Math.round((result.perAsset[sym].nativeAlloc || 0) * 100) / 100;
    });
    setDraft(d);
    setSplitSummary({
      toBinanceUSD: result.toBinanceUSD,
      toBinanceEGP: result.toBinanceEGP,
      toThndrSafeEGP: result.toThndrSafeEGP,
    });
    setFinalizing(false);
  }

  function startFinalizing() {
    const initBuyPrices = {};
    const initFees = {};
    ORDER.forEach((sym) => {
      if (n(draft[sym]) > 0.005) {
        initBuyPrices[sym] = Number.isFinite(prices[sym]) ? prices[sym] : 0;
        initFees[sym] = Number.isFinite(assetFees[sym])
          ? assetFees[sym]
          : (ASSET_META[sym].feePercent ?? 0);
      }
    });
    setBuyPrices(initBuyPrices);
    setAssetFees((prev) => ({ ...prev, ...initFees }));
    setFinalizing(true);
  }

  function handleApplyMonth() {
    if (!draft) return;
    const sumEGP =
      USD_POOL.reduce((a, s) => a + n(draft[s]), 0) * (egpPerUsd + fxSpread) +
      EGP_POOL.reduce((a, s) => a + n(draft[s]), 0);
    applyMonth(sumEGP, draft, holdings, prices, egpPerUsd, {
      buyPrices,
      feePercents: assetFees,
    });
    setFinalizing(false);
    setTab('holdings');
  }

  if (!ready) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 text-sm text-slate-400">
        Loading…
      </div>
    );
  }

  if (!onboarded) {
    return (
      <>
        <Onboarding
          holdings={holdings}
          prices={prices}
          setQty={setQty}
          setCashValue={setCashValue}
          setPrice={setPrice}
          egpPerUsd={egpPerUsd}
          setEgpPerUsd={setEgpPerUsd}
          finnhubKey={finnhubKey}
          setFinnhubKey={setFinnhubKey}
          priceStatus={priceStatus}
          onRefresh={() => {
            refreshLivePrices();
            refreshFx();
          }}
          onScanPrices={() => {
            setReviewStep('upload');
            setScannerOpen(true);
          }}
          onDone={captureInitialInvestment}
          importData={importData}
          setImportStatus={setImportStatus}
        />

        {/* Stock Scanner Modal */}
        <StockScannerModal
          isOpen={scannerOpen && reviewStep === 'upload'}
          onClose={() => {
            setScannerOpen(false);
            setReviewStep(null);
            setScannedPrices([]);
          }}
          onResults={handleScanResults}
        />

        {/* Review Scanned Prices Modal */}
        {scannerOpen && reviewStep === 'review' && (
          <ReviewScannedPricesModal
            isOpen={true}
            scannedPrices={scannedPrices}
            onUpdatePrice={handleUpdateScannedPrice}
            onApply={handleApplyScannedPrices}
            onClose={() => {
              setScannerOpen(false);
              setReviewStep(null);
              setScannedPrices([]);
            }}
          />
        )}
      </>
    );
  }

  const binanceUSD = USD_POOL.reduce((a, s) => a + calc.perAsset[s].currentValueUSD, 0);
  const thndrUSD = EGP_POOL.filter((ticker) => ticker !== 'SAFE').reduce(
    (a, s) => a + calc.perAsset[s].currentValueUSD,
    0
  );
  const safeUSD = calc.perAsset.SAFE.currentValueUSD;
  const totalUSD = calc.globalTotalUSD;

  return (
    <div
      className="min-h-screen bg-slate-950 text-slate-100"
      style={{ fontFamily: 'Inter, system-ui, sans-serif' }}
    >
      <style>{`@import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=IBM+Plex+Mono:wght@500;600&display=swap'); .mono { font-family: 'IBM Plex Mono', monospace; }`}</style>

      <div className="mx-auto max-w-2xl px-4 pt-6 pb-24">
        <header className="mb-5 flex items-center justify-between">
          <div>
            <h1 className="text-lg font-semibold tracking-tight">Portfolio Rebalancer</h1>
            <p className="text-xs text-slate-500">Buy-only · never sells what you hold</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                setReviewStep('upload');
                setScannerOpen(true);
              }}
              className="flex items-center gap-1.5 rounded-full border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs text-slate-200 transition-colors hover:border-emerald-400/50 hover:text-emerald-400"
            >
              <Upload size={13} />
              Scan prices
            </button>
            <button
              onClick={() => {
                refreshLivePrices();
                refreshFx();
              }}
              disabled={priceStatus === 'loading'}
              className="flex items-center gap-1.5 rounded-full border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs text-slate-200 transition-colors hover:border-amber-400/50 hover:text-amber-400 disabled:opacity-60"
            >
              <RefreshCw size={13} className={priceStatus === 'loading' ? 'animate-spin' : ''} />
              {priceStatus === 'loading' ? 'Refreshing…' : 'Refresh prices'}
            </button>
          </div>
        </header>

        {priceStatus === 'error' && (
          <p className="-mt-3 mb-4 text-xs text-rose-400">
            Couldn't reach the live price feed — you can still edit prices by hand below.
          </p>
        )}
        {priceStatus === 'live' && lastFetched && (
          <p className="-mt-3 mb-4 text-xs text-slate-600">
            Crypto, stock, and FX updated at{' '}
            {lastFetched.toLocaleTimeString([], {
              hour: '2-digit',
              minute: '2-digit',
            })}
          </p>
        )}

        <div className="mb-5 rounded-xl border border-slate-800 bg-slate-900/60 p-4">
          <div className="mb-3 flex items-center justify-between">
            <span className="text-xs tracking-wide text-slate-500 uppercase">Total portfolio</span>
            <span className="mono text-xl font-semibold">${fmtMoney(totalUSD)}</span>
          </div>
          <div className="flex h-2.5 w-full overflow-hidden rounded-full bg-slate-800">
            <div
              className="bg-amber-500"
              style={{
                width: `${totalUSD ? (binanceUSD / totalUSD) * 100 : 0}%`,
              }}
            />
            <div
              className="bg-emerald-500"
              style={{
                width: `${totalUSD ? (thndrUSD / totalUSD) * 100 : 0}%`,
              }}
            />
            <div
              className="bg-slate-500"
              style={{ width: `${totalUSD ? (safeUSD / totalUSD) * 100 : 0}%` }}
            />
          </div>
          <div className="mt-2 flex justify-between text-xs text-slate-400">
            <span>
              Binance {fmtPct(totalUSD ? binanceUSD / totalUSD : 0)}{' '}
              <span className="text-slate-600">
                / {fmtPct(USD_POOL.reduce((a, s) => a + ASSET_META[s].weight, 0))}
              </span>
            </span>
            <span>
              Thndr {fmtPct(totalUSD ? thndrUSD / totalUSD : 0)}{' '}
              <span className="text-slate-600">
                /{' '}
                {fmtPct(
                  EGP_POOL.reduce((a, s) => a + ASSET_META[s].weight, 0) - ASSET_META.SAFE.weight
                )}
              </span>
            </span>
            <span>
              Safe {fmtPct(totalUSD ? safeUSD / totalUSD : 0)}{' '}
              <span className="text-slate-600">/ {fmtPct(ASSET_META.SAFE.weight)}</span>
            </span>
          </div>
        </div>

        <nav className="mb-5 flex gap-1 rounded-full border border-slate-800 bg-slate-900 p-1">
          {[
            ['holdings', 'Holdings'],
            ['rebalance', 'This month'],
            ['history', 'History'],
          ].map(([key, label]) => (
            <button
              key={key}
              onClick={() => setTab(key)}
              className={`flex-1 rounded-full py-1.5 text-sm transition ${tab === key ? 'bg-amber-500 font-medium text-slate-950' : 'text-slate-400'}`}
            >
              {label}
            </button>
          ))}
        </nav>

        {tab === 'holdings' && (
          <div className="space-y-5">
            <PoolCard
              title="Binance · USD"
              targetShare={USD_POOL.reduce((a, s) => a + ASSET_META[s].weight, 0)}
              syms={USD_POOL}
              holdings={holdings}
              prices={prices}
              calc={calc}
              setQty={setQty}
              setPrice={setPrice}
              isLive={isLive}
              currencySymbol="$"
            />
            <PoolCard
              title="Thndr + Safe · EGP"
              targetShare={EGP_POOL.reduce((a, s) => a + ASSET_META[s].weight, 0)}
              syms={EGP_POOL}
              holdings={holdings}
              prices={prices}
              calc={calc}
              setQty={setQty}
              setCashValue={setCashValue}
              setPrice={setPrice}
              isLive={isLive}
              currencySymbol="E£"
            />

            <div className="space-y-3 rounded-xl border border-slate-800 bg-slate-900/60 p-4">
              <div className="flex items-center justify-between text-sm">
                <span className="text-slate-400">USD → EGP rate</span>
                <div className="flex items-center gap-2">
                  <NumField
                    value={egpPerUsd}
                    onChange={setEgpPerUsd}
                    decimals={2}
                    className="w-28"
                  />
                  {fxStatus === 'live' && <Pill tone="emerald">live</Pill>}
                  {fxStatus === 'error' && <Pill tone="rose">manual</Pill>}
                </div>
              </div>
              <div className="flex items-center justify-between text-sm">
                <div>
                  <span className="text-slate-400">FX spread (conversion fee)</span>
                  <p className="mt-0.5 text-xs text-slate-600">
                    Added to USD → EGP rate for new contributions
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <NumField value={fxSpread} onChange={setFxSpread} decimals={2} className="w-20" />
                  <span className="text-xs text-slate-500">EGP/$</span>
                </div>
              </div>
              <div className="border-t border-slate-800 pt-3">
                <label className="block text-sm">
                  <span className="text-slate-400">
                    Finnhub API key{' '}
                    <span className="text-slate-600">
                      (optional, free at finnhub.io — to enable live exchange prices)
                    </span>
                  </span>
                  <input
                    type="text"
                    value={finnhubKey}
                    onChange={(e) => setFinnhubKey(e.target.value)}
                    placeholder="paste key to enable live exchange prices"
                    className="mt-1 w-full rounded-md border border-slate-700 bg-slate-800 px-2 py-1.5 text-sm text-slate-100 focus:border-amber-400 focus:ring-1 focus:ring-amber-400 focus:outline-none"
                  />
                </label>
              </div>
            </div>

            <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
              <h3 className="mb-3 text-sm font-medium text-slate-300">Data Management</h3>
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={exportData}
                  className="flex items-center gap-1.5 rounded-full border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs text-slate-200 transition-colors hover:border-amber-400/50 hover:text-amber-400"
                >
                  <Download size={12} /> Export data
                </button>
                <label className="flex items-center gap-1.5 rounded-full border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs text-slate-200 transition-colors hover:border-emerald-400/50 hover:text-emerald-400">
                  <Upload size={12} /> Import data
                  <input
                    type="file"
                    accept=".json,application/json"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      try {
                        await importData(file);
                        setImportStatus({
                          type: 'success',
                          message: 'Data imported successfully!',
                        });
                      } catch (err) {
                        setImportStatus({
                          type: 'error',
                          message: err.message || 'Import failed',
                        });
                      }
                      e.target.value = '';
                    }}
                    className="hidden"
                  />
                </label>
                <button
                  onClick={resetAll}
                  className="flex items-center gap-1.5 rounded-full border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs text-slate-200 transition-colors hover:border-rose-400/50 hover:text-rose-400"
                >
                  <Trash2 size={12} /> Reset all
                </button>
              </div>
              {importStatus && (
                <div
                  className={`mt-3 flex items-center gap-2 text-xs ${
                    importStatus.type === 'success' ? 'text-emerald-400' : 'text-rose-400'
                  }`}
                >
                  <AlertCircle size={12} />
                  {importStatus.message}
                </div>
              )}
            </div>
          </div>
        )}

        {tab === 'rebalance' && (
          <div className="space-y-5">
            <div className="space-y-3 rounded-xl border border-slate-800 bg-slate-900/60 p-4">
              <p className="text-xs text-slate-500">
                Enter what you're adding this month in EGP. The tool works out how much to convert
                to USD for Binance and how much to keep in EGP for Thndr/Safe, based on whichever of
                your selected assets are furthest below target.
              </p>
              <label className="block">
                <span className="text-xs text-slate-500">Monthly contribution (EGP)</span>
                <NumField value={monthlyEGP} onChange={setMonthlyEGP} decimals={2} suffix="EGP" />
              </label>

              <div>
                <span className="mb-2 block text-xs text-slate-500">
                  Allocate this contribution to:
                </span>
                <div className="grid grid-cols-4 gap-2">
                  {ORDER.map((sym) => (
                    <label
                      key={sym}
                      className="flex items-center gap-1.5 rounded-md border border-slate-800 bg-slate-800/50 px-2 py-1.5 text-xs text-slate-300"
                    >
                      <input
                        type="checkbox"
                        checked={isAssetSelected(sym)}
                        onChange={() => toggleAsset(sym)}
                        className="h-3.5 w-3.5 rounded border-slate-600 bg-slate-900 text-amber-500 focus:ring-1 focus:ring-amber-400"
                      />
                      {sym}
                    </label>
                  ))}
                </div>
              </div>

              <button
                onClick={buildDraft}
                className="w-full rounded-lg bg-amber-500 py-2 text-sm font-medium text-slate-950"
              >
                Calculate split & allocation
              </button>
            </div>

            {draft && splitSummary && (
              <>
                <div className="space-y-2 rounded-xl border border-slate-800 bg-slate-900/60 p-4 text-sm">
                  <div className="flex items-baseline justify-between">
                    <span className="text-slate-400">Convert to USD → Binance</span>
                    <span className="mono text-amber-400">
                      E£{fmtMoney(splitSummary.toBinanceEGP)}{' '}
                      <span className="text-xs text-slate-500">
                        (≈ ${fmtMoney(splitSummary.toBinanceUSD)})
                      </span>
                    </span>
                  </div>
                  <div className="flex items-baseline justify-between">
                    <span className="text-slate-400">Keep in EGP → Thndr/Safe</span>
                    <span className="mono text-emerald-400">
                      E£{fmtMoney(splitSummary.toThndrSafeEGP)}
                    </span>
                  </div>
                </div>

                {!finalizing ? (
                  <>
                    <AllocationTable
                      title="Binance · USD"
                      syms={USD_POOL.filter(isAssetSelected)}
                      draft={draft}
                      prices={prices}
                      setDraft={setDraft}
                      currencySymbol="$"
                      budget={splitSummary.toBinanceUSD}
                    />
                    <AllocationTable
                      title="Thndr + Safe · EGP"
                      syms={EGP_POOL.filter(isAssetSelected)}
                      draft={draft}
                      prices={prices}
                      setDraft={setDraft}
                      currencySymbol="E£"
                      budget={splitSummary.toThndrSafeEGP}
                    />
                    <button
                      onClick={startFinalizing}
                      className="flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-500 py-2.5 text-sm font-medium text-slate-950"
                    >
                      <Check size={16} /> Review & finalize purchase
                    </button>
                  </>
                ) : (
                  <FinalizePurchase
                    draft={draft}
                    buyPrices={buyPrices}
                    setBuyPrices={setBuyPrices}
                    assetFees={assetFees}
                    setAssetFees={setAssetFees}
                    onCancel={() => setFinalizing(false)}
                    onConfirm={handleApplyMonth}
                  />
                )}
              </>
            )}
          </div>
        )}

        {tab === 'history' && (
          <div className="space-y-5">
            {/* Overall Portfolio ROI */}
            {(history.length > 0 || initialHoldingsSnapshot) && (
              <OverallROISection
                holdings={holdings}
                prices={prices}
                egpPerUsd={egpPerUsd}
                history={history}
                initialInvestmentEGP={initialInvestmentEGP}
                delta={delta}
              />
            )}

            {/* Monthly ROI breakdown */}
            {!initialHoldingsSnapshot && history.length === 0 ? (
              <p className="py-8 text-center text-sm text-slate-500">No months logged yet.</p>
            ) : (
              <>
                <h2 className="px-1 text-sm font-medium text-slate-400">Performance by Month</h2>

                {/* Month 0: Initial Investment */}
                {initialHoldingsSnapshot && (
                  <div className="overflow-hidden rounded-xl border border-slate-800 bg-slate-900/60">
                    <button
                      onClick={() =>
                        setExpandedMonth(expandedMonth === 'initial' ? null : 'initial')
                      }
                      className="flex w-full items-center justify-between px-4 py-3 text-sm"
                    >
                      <span className="flex items-center gap-2 text-slate-300">
                        <Clock size={14} className="text-slate-500" /> Initial Investment
                      </span>
                      <div className="flex items-center gap-3">
                        {(() => {
                          const roiData = calculateROIForMonth(
                            history,
                            -1,
                            prices,
                            egpPerUsd,
                            initialHoldingsSnapshot,
                            initialInvestmentEGP
                          );
                          if (roiData) {
                            return (
                              <span
                                className={`text-xs font-medium ${roiData.gainLossEGP >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}
                              >
                                {roiData.gainLossEGP >= 0 ? '+' : ''}
                                {fmtPct(roiData.roiPercent / 100)}
                              </span>
                            );
                          }
                          return null;
                        })()}
                        {expandedMonth === 'initial' ? (
                          <ChevronUp size={16} className="text-slate-500" />
                        ) : (
                          <ChevronDown size={16} className="text-slate-500" />
                        )}
                      </div>
                    </button>
                    {expandedMonth === 'initial' && (
                      <div className="space-y-3 px-4 pb-4">
                        <div className="grid grid-cols-2 gap-3">
                          <div className="text-xs">
                            <span className="text-slate-500">Invested</span>
                            <div className="mono mt-0.5 text-slate-200">
                              E£{fmtMoney(initialInvestmentEGP)}
                            </div>
                          </div>
                          <div className="text-xs">
                            <span className="text-slate-500">Current Value</span>
                            <div className="mono mt-0.5 text-slate-200">
                              {(() => {
                                const roiData = calculateROIForMonth(
                                  history,
                                  -1,
                                  prices,
                                  egpPerUsd,
                                  initialHoldingsSnapshot,
                                  initialInvestmentEGP
                                );
                                return `E£${fmtMoney(roiData?.currentValueEGP || 0)}`;
                              })()}
                            </div>
                          </div>
                        </div>
                        <div className="border-t border-slate-800 pt-3">
                          <div className="mb-1 text-xs text-slate-500">
                            Initial portfolio allocation:
                          </div>
                          {ORDER.map((sym) => {
                            const holding = initialHoldingsSnapshot[sym];
                            const price = prices[sym];
                            if (!holding) return null;

                            const nativeValue = ASSET_META[sym].isCash
                              ? Number(holding.value) || 0
                              : (Number(holding.qty) || 0) * (Number(price) || 0);

                            if (nativeValue < 0.01) return null;

                            return (
                              <div key={sym} className="flex justify-between text-xs">
                                <span className="text-slate-400">{sym}</span>
                                <span className="mono text-slate-300">
                                  {ASSET_META[sym].currency === 'USD' ? '$' : 'E£'}
                                  {fmtMoney(nativeValue)}
                                </span>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Monthly contributions, grouped by month */}
                {groupHistoryByMonth(history).map((group) => (
                  <div key={group.key} className="space-y-2">
                    <div className="flex items-baseline justify-between px-1 pt-2">
                      <h3 className="text-xs font-semibold tracking-wide text-slate-500 uppercase">
                        {group.label}
                      </h3>
                      <span className="mono text-xs text-slate-600">
                        E£{fmtMoney(group.entries.reduce((a, m) => a + n(m.monthlyEGP), 0))}
                      </span>
                    </div>

                    {group.entries.map((m) => {
                      const idx = m.idx;
                      const open = expandedMonth === idx;
                      const d = new Date(m.date);
                      const roiData = calculateROIForMonth(
                        history,
                        idx,
                        prices,
                        egpPerUsd,
                        initialHoldingsSnapshot,
                        initialInvestmentEGP
                      );

                      return (
                        <div
                          key={idx}
                          className="overflow-hidden rounded-xl border border-slate-800 bg-slate-900/60"
                        >
                          <button
                            onClick={() => setExpandedMonth(open ? null : idx)}
                            className="flex w-full items-center justify-between px-4 py-3 text-sm"
                          >
                            <span className="flex items-center gap-2 text-slate-300">
                              <Clock size={14} className="text-slate-500" />{' '}
                              {d.toLocaleDateString(undefined, {
                                year: 'numeric',
                                month: 'long',
                                day: 'numeric',
                              })}
                            </span>
                            <div className="flex items-center gap-3">
                              {roiData && (
                                <span
                                  className={`text-xs font-medium ${roiData.gainLossEGP >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}
                                >
                                  {roiData.gainLossEGP >= 0 ? '+' : ''}
                                  {fmtPct(roiData.roiPercent / 100)}
                                </span>
                              )}
                              {open ? (
                                <ChevronUp size={16} className="text-slate-500" />
                              ) : (
                                <ChevronDown size={16} className="text-slate-500" />
                              )}
                            </div>
                          </button>
                          {open && (
                            <div className="space-y-3 px-4 pb-4">
                              <div className="grid grid-cols-2 gap-3">
                                <div className="text-xs">
                                  <span className="text-slate-500">Invested</span>
                                  <div className="mono mt-0.5 text-slate-200">
                                    E£{fmtMoney(roiData?.investedEGP || 0)}
                                  </div>
                                </div>
                                <div className="text-xs">
                                  <span className="text-slate-500">Current Value</span>
                                  <div className="mono mt-0.5 text-slate-200">
                                    E£{fmtMoney(roiData?.currentValueEGP || 0)}
                                  </div>
                                </div>
                              </div>
                              <div className="border-t border-slate-800 pt-3">
                                <div className="mb-1 text-xs text-slate-500">
                                  E£{fmtMoney(m.monthlyEGP)} added · $
                                  {fmtMoney(USD_POOL.reduce((a, s) => a + n(m.allocation[s]), 0))}{' '}
                                  to Binance · E£
                                  {fmtMoney(
                                    EGP_POOL.reduce((a, s) => a + n(m.allocation[s]), 0)
                                  )}{' '}
                                  to Thndr/Safe
                                </div>
                                {ORDER.map((sym) =>
                                  n(m.allocation[sym]) > 0.005 ? (
                                    <div key={sym} className="flex justify-between text-xs">
                                      <span className="text-slate-400">{sym}</span>
                                      <span className="mono text-slate-300">
                                        {ASSET_META[sym].currency === 'USD' ? '$' : 'E£'}
                                        {fmtMoney(m.allocation[sym])}
                                      </span>
                                    </div>
                                  ) : null
                                )}
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                ))}
              </>
            )}
          </div>
        )}

        {/* Stock Scanner Modal */}
        <StockScannerModal
          isOpen={scannerOpen && reviewStep === 'upload'}
          onClose={() => {
            setScannerOpen(false);
            setReviewStep(null);
            setScannedPrices([]);
          }}
          onResults={handleScanResults}
        />

        {/* Review Scanned Prices Modal */}
        {scannerOpen && reviewStep === 'review' && (
          <ReviewScannedPricesModal
            isOpen={true}
            scannedPrices={scannedPrices}
            onUpdatePrice={handleUpdateScannedPrice}
            onApply={handleApplyScannedPrices}
            onClose={() => {
              setScannerOpen(false);
              setReviewStep(null);
              setScannedPrices([]);
            }}
          />
        )}
      </div>
    </div>
  );
}
