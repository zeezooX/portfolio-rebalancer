import { useState, useCallback } from "react";
import {
  RefreshCw,
  Check,
  Clock,
  Trash2,
  ChevronDown,
  ChevronUp,
  Download,
  Upload,
  AlertCircle,
} from "lucide-react";
import { ORDER, ASSET_META, USD_POOL, EGP_POOL } from "./constants/assets";
import { computeAllocations } from "./utils/allocations";
import { fmtMoney, fmtPct, n } from "./utils/formatters";
import { calculateROIForMonth } from "./utils/roi";
import { useRebalancer } from "./hooks/useRebalancer";
import { PoolCard } from "./components/PoolCard";
import { AllocationTable } from "./components/AllocationTable";
import { Onboarding } from "./components/Onboarding";
import { NumField } from "./components/NumField";
import { Pill } from "./components/Pill";
import { OverallROISection } from "./components/OverallROISection";
import { StockScannerModal } from "./components/StockScannerModal";
import { ReviewScannedPricesModal } from "./components/ReviewScannedPricesModal";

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
  } = useRebalancer();

  const [tab, setTab] = useState("holdings");
  const [importStatus, setImportStatus] = useState(null);

  // Stock scanner state
  const [scannerOpen, setScannerOpen] = useState(false);
  const [scannedPrices, setScannedPrices] = useState([]);
  const [reviewStep, setReviewStep] = useState(null);

  const isLive = useCallback(
    (sym) => {
      const meta = ASSET_META[sym];
      return meta.live || (meta.liveWithKey && !!finnhubKey);
    },
    [finnhubKey],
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
      setReviewStep("review");
    },
    [prices],
  );

  const handleApplyScannedPrices = useCallback(() => {
    // Update prices for each scanned ticker
    scannedPrices.forEach(({ ticker, price }) => {
      if (ticker && price > 0) {
        setPrice(ticker, price);
      }
    });
    setScannedPrices([]);
    setReviewStep(null);
    setScannerOpen(false);
  }, [scannedPrices, setPrice]);

  const handleUpdateScannedPrice = useCallback((ticker, newPrice) => {
    setScannedPrices((prev) =>
      prev.map((p) => (p.ticker === ticker ? { ...p, price: newPrice } : p)),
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
          ASSET_META[sym].currency === "USD"
            ? nativeValue * egpPerUsd
            : nativeValue;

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
  }

  function handleApplyMonth() {
    if (!draft) return;
    const sumEGP =
      USD_POOL.reduce((a, s) => a + n(draft[s]), 0) * (egpPerUsd + fxSpread) +
      EGP_POOL.reduce((a, s) => a + n(draft[s]), 0);
    applyMonth(sumEGP, draft, holdings, prices, egpPerUsd);
    setTab("holdings");
  }

  if (!ready) {
    return (
      <div className="min-h-screen bg-slate-950 flex items-center justify-center text-slate-400 text-sm">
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
            setReviewStep("upload");
            setScannerOpen(true);
          }}
          onDone={captureInitialInvestment}
        />

        {/* Stock Scanner Modal */}
        <StockScannerModal
          isOpen={scannerOpen && reviewStep === "upload"}
          onClose={() => {
            setScannerOpen(false);
            setReviewStep(null);
            setScannedPrices([]);
          }}
          onResults={handleScanResults}
        />

        {/* Review Scanned Prices Modal */}
        {scannerOpen && reviewStep === "review" && (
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

  const binanceUSD = USD_POOL.reduce(
    (a, s) => a + calc.perAsset[s].currentValueUSD,
    0,
  );
  const thndrUSD = ["BWA", "AZG", "MTF"].reduce(
    (a, s) => a + calc.perAsset[s].currentValueUSD,
    0,
  );
  const safeUSD = calc.perAsset.SAFE.currentValueUSD;
  const totalUSD = calc.globalTotalUSD;

  return (
    <div
      className="min-h-screen bg-slate-950 text-slate-100"
      style={{ fontFamily: "Inter, system-ui, sans-serif" }}
    >
      <style>{`@import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=IBM+Plex+Mono:wght@500;600&display=swap'); .mono { font-family: 'IBM Plex Mono', monospace; }`}</style>

      <div className="max-w-2xl mx-auto px-4 pt-6 pb-24">
        <header className="flex items-center justify-between mb-5">
          <div>
            <h1 className="text-lg font-semibold tracking-tight">
              Portfolio Rebalancer
            </h1>
            <p className="text-xs text-slate-500">
              Buy-only · never sells what you hold
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                setReviewStep("upload");
                setScannerOpen(true);
              }}
              className="flex items-center gap-1.5 text-xs text-slate-200 hover:text-emerald-400 hover:border-emerald-400/50 bg-slate-800 border border-slate-700 rounded-full px-3 py-1.5 transition-colors"
            >
              <Upload size={13} />
              Scan prices
            </button>
            <button
              onClick={() => {
                refreshLivePrices();
                refreshFx();
              }}
              disabled={priceStatus === "loading"}
              className="flex items-center gap-1.5 text-xs text-slate-200 hover:text-amber-400 hover:border-amber-400/50 bg-slate-800 border border-slate-700 rounded-full px-3 py-1.5 transition-colors disabled:opacity-60"
            >
              <RefreshCw
                size={13}
                className={priceStatus === "loading" ? "animate-spin" : ""}
              />
              {priceStatus === "loading" ? "Refreshing…" : "Refresh prices"}
            </button>
          </div>
        </header>

        {priceStatus === "error" && (
          <p className="text-xs text-rose-400 -mt-3 mb-4">
            Couldn't reach the live price feed — you can still edit prices by
            hand below.
          </p>
        )}
        {priceStatus === "live" && lastFetched && (
          <p className="text-xs text-slate-600 -mt-3 mb-4">
            Crypto, stock, and FX updated at{" "}
            {lastFetched.toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit",
            })}
          </p>
        )}

        <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4 mb-5">
          <div className="flex items-center justify-between mb-3">
            <span className="text-xs uppercase tracking-wide text-slate-500">
              Total portfolio
            </span>
            <span className="mono text-xl font-semibold">
              ${fmtMoney(totalUSD)}
            </span>
          </div>
          <div className="flex h-2.5 w-full rounded-full overflow-hidden bg-slate-800">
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
          <div className="flex justify-between mt-2 text-xs text-slate-400">
            <span>
              Binance {fmtPct(totalUSD ? binanceUSD / totalUSD : 0)}{" "}
              <span className="text-slate-600">/ 45%</span>
            </span>
            <span>
              Thndr {fmtPct(totalUSD ? thndrUSD / totalUSD : 0)}{" "}
              <span className="text-slate-600">/ 40%</span>
            </span>
            <span>
              Safe {fmtPct(totalUSD ? safeUSD / totalUSD : 0)}{" "}
              <span className="text-slate-600">/ 15%</span>
            </span>
          </div>
        </div>

        <nav className="flex gap-1 mb-5 bg-slate-900 rounded-full p-1 border border-slate-800">
          {[
            ["holdings", "Holdings"],
            ["rebalance", "This month"],
            ["history", "History"],
          ].map(([key, label]) => (
            <button
              key={key}
              onClick={() => setTab(key)}
              className={`flex-1 text-sm rounded-full py-1.5 transition ${tab === key ? "bg-amber-500 text-slate-950 font-medium" : "text-slate-400"}`}
            >
              {label}
            </button>
          ))}
        </nav>

        {tab === "holdings" && (
          <div className="space-y-5">
            <PoolCard
              title="Binance · USD"
              targetShare={0.45}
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
              targetShare={0.55}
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

            <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4 space-y-3">
              <div className="flex items-center justify-between text-sm">
                <span className="text-slate-400">USD → EGP rate</span>
                <div className="flex items-center gap-2">
                  <NumField
                    value={egpPerUsd}
                    onChange={setEgpPerUsd}
                    decimals={2}
                    className="w-28"
                  />
                  {fxStatus === "live" && <Pill tone="emerald">live</Pill>}
                  {fxStatus === "error" && <Pill tone="rose">manual</Pill>}
                </div>
              </div>
              <div className="flex items-center justify-between text-sm">
                <div>
                  <span className="text-slate-400">
                    FX spread (conversion fee)
                  </span>
                  <p className="text-xs text-slate-600 mt-0.5">
                    Added to USD → EGP rate for new contributions
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <NumField
                    value={fxSpread}
                    onChange={setFxSpread}
                    decimals={2}
                    className="w-20"
                  />
                  <span className="text-xs text-slate-500">EGP/$</span>
                </div>
              </div>
              <div className="border-t border-slate-800 pt-3">
                <label className="block text-sm">
                  <span className="text-slate-400">
                    Finnhub API key{" "}
                    <span className="text-slate-600">
                      (optional, free at finnhub.io — to enable live exchange
                      prices)
                    </span>
                  </span>
                  <input
                    type="text"
                    value={finnhubKey}
                    onChange={(e) => setFinnhubKey(e.target.value)}
                    placeholder="paste key to enable live exchange prices"
                    className="mt-1 w-full bg-slate-800 border border-slate-700 rounded-md px-2 py-1.5 text-sm text-slate-100 focus:outline-none focus:ring-1 focus:ring-amber-400 focus:border-amber-400"
                  />
                </label>
              </div>
            </div>

            <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
              <h3 className="text-sm font-medium text-slate-300 mb-3">
                Data Management
              </h3>
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={exportData}
                  className="flex items-center gap-1.5 text-xs text-slate-200 hover:text-amber-400 bg-slate-800 hover:border-amber-400/50 border border-slate-700 rounded-full px-3 py-1.5 transition-colors cursor-pointer"
                >
                  <Download size={12} /> Export data
                </button>
                <label className="flex items-center gap-1.5 text-xs text-slate-200 hover:text-emerald-400 bg-slate-800 hover:border-emerald-400/50 border border-slate-700 rounded-full px-3 py-1.5 transition-colors cursor-pointer">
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
                          type: "success",
                          message: "Data imported successfully!",
                        });
                      } catch (err) {
                        setImportStatus({
                          type: "error",
                          message: err.message || "Import failed",
                        });
                      }
                      e.target.value = "";
                    }}
                    className="hidden"
                  />
                </label>
                <button
                  onClick={resetAll}
                  className="flex items-center gap-1.5 text-xs text-slate-200 hover:text-rose-400 bg-slate-800 hover:border-rose-400/50 border border-slate-700 rounded-full px-3 py-1.5 transition-colors cursor-pointer"
                >
                  <Trash2 size={12} /> Reset all
                </button>
              </div>
              {importStatus && (
                <div
                  className={`mt-3 flex items-center gap-2 text-xs ${
                    importStatus.type === "success"
                      ? "text-emerald-400"
                      : "text-rose-400"
                  }`}
                >
                  <AlertCircle size={12} />
                  {importStatus.message}
                </div>
              )}
            </div>
          </div>
        )}

        {tab === "rebalance" && (
          <div className="space-y-5">
            <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4 space-y-3">
              <p className="text-xs text-slate-500">
                Enter what you're adding this month in EGP. The tool works out
                how much to convert to USD for Binance and how much to keep in
                EGP for Thndr/Safe, based on whichever assets are furthest below
                target.
              </p>
              <label className="block">
                <span className="text-xs text-slate-500">
                  Monthly contribution (EGP)
                </span>
                <NumField
                  value={monthlyEGP}
                  onChange={setMonthlyEGP}
                  decimals={2}
                  suffix="EGP"
                />
              </label>
              <button
                onClick={buildDraft}
                className="w-full bg-amber-500 text-slate-950 font-medium rounded-lg py-2 text-sm"
              >
                Calculate split & allocation
              </button>
            </div>

            {draft && splitSummary && (
              <>
                <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4 space-y-2 text-sm">
                  <div className="flex justify-between items-baseline">
                    <span className="text-slate-400">
                      Convert to USD → Binance
                    </span>
                    <span className="mono text-amber-400">
                      E£{fmtMoney(splitSummary.toBinanceEGP)}{" "}
                      <span className="text-slate-500 text-xs">
                        (≈ ${fmtMoney(splitSummary.toBinanceUSD)})
                      </span>
                    </span>
                  </div>
                  <div className="flex justify-between items-baseline">
                    <span className="text-slate-400">
                      Keep in EGP → Thndr/Safe
                    </span>
                    <span className="mono text-emerald-400">
                      E£{fmtMoney(splitSummary.toThndrSafeEGP)}
                    </span>
                  </div>
                </div>
                <AllocationTable
                  title="Binance · USD"
                  syms={USD_POOL}
                  draft={draft}
                  prices={prices}
                  setDraft={setDraft}
                  currencySymbol="$"
                  budget={splitSummary.toBinanceUSD}
                />
                <AllocationTable
                  title="Thndr + Safe · EGP"
                  syms={EGP_POOL}
                  draft={draft}
                  prices={prices}
                  setDraft={setDraft}
                  currencySymbol="E£"
                  budget={splitSummary.toThndrSafeEGP}
                />
                <button
                  onClick={handleApplyMonth}
                  className="w-full flex items-center justify-center gap-2 bg-emerald-500 text-slate-950 font-medium rounded-lg py-2.5 text-sm"
                >
                  <Check size={16} /> Confirm & add to holdings
                </button>
              </>
            )}
          </div>
        )}

        {tab === "history" && (
          <div className="space-y-5">
            {/* Overall Portfolio ROI */}
            {(history.length > 0 || initialHoldingsSnapshot) && (
              <OverallROISection
                holdings={holdings}
                prices={prices}
                egpPerUsd={egpPerUsd}
                history={history}
                initialInvestmentEGP={initialInvestmentEGP}
              />
            )}

            {/* Monthly ROI breakdown */}
            {!initialHoldingsSnapshot && history.length === 0 ? (
              <p className="text-sm text-slate-500 text-center py-8">
                No months logged yet.
              </p>
            ) : (
              <>
                <h2 className="text-sm font-medium text-slate-400 px-1">
                  Performance by Month
                </h2>

                {/* Month 0: Initial Investment */}
                {initialHoldingsSnapshot && (
                  <div className="rounded-xl border border-slate-800 bg-slate-900/60 overflow-hidden">
                    <button
                      onClick={() =>
                        setExpandedMonth(
                          expandedMonth === "initial" ? null : "initial",
                        )
                      }
                      className="w-full flex items-center justify-between px-4 py-3 text-sm"
                    >
                      <span className="flex items-center gap-2 text-slate-300">
                        <Clock size={14} className="text-slate-500" /> Initial
                        Investment
                      </span>
                      <div className="flex items-center gap-3">
                        {(() => {
                          const roiData = calculateROIForMonth(
                            history,
                            -1,
                            prices,
                            egpPerUsd,
                            initialHoldingsSnapshot,
                            initialInvestmentEGP,
                          );
                          if (roiData) {
                            return (
                              <span
                                className={`text-xs font-medium ${roiData.gainLossEGP >= 0 ? "text-emerald-400" : "text-rose-400"}`}
                              >
                                {roiData.gainLossEGP >= 0 ? "+" : ""}
                                {fmtPct(roiData.roiPercent / 100)}
                              </span>
                            );
                          }
                          return null;
                        })()}
                        {expandedMonth === "initial" ? (
                          <ChevronUp size={16} className="text-slate-500" />
                        ) : (
                          <ChevronDown size={16} className="text-slate-500" />
                        )}
                      </div>
                    </button>
                    {expandedMonth === "initial" && (
                      <div className="px-4 pb-4 space-y-3">
                        <div className="grid grid-cols-2 gap-3">
                          <div className="text-xs">
                            <span className="text-slate-500">Invested</span>
                            <div className="mono text-slate-200 mt-0.5">
                              E£{fmtMoney(initialInvestmentEGP)}
                            </div>
                          </div>
                          <div className="text-xs">
                            <span className="text-slate-500">
                              Current Value
                            </span>
                            <div className="mono text-slate-200 mt-0.5">
                              {(() => {
                                const roiData = calculateROIForMonth(
                                  history,
                                  -1,
                                  prices,
                                  egpPerUsd,
                                  initialHoldingsSnapshot,
                                  initialInvestmentEGP,
                                );
                                return `E£${fmtMoney(roiData?.currentValueEGP || 0)}`;
                              })()}
                            </div>
                          </div>
                        </div>
                        <div className="border-t border-slate-800 pt-3">
                          <div className="text-slate-500 text-xs mb-1">
                            Initial portfolio allocation:
                          </div>
                          {ORDER.map((sym) => {
                            const holding = initialHoldingsSnapshot[sym];
                            const price = prices[sym];
                            if (!holding) return null;

                            const nativeValue = ASSET_META[sym].isCash
                              ? Number(holding.value) || 0
                              : (Number(holding.qty) || 0) *
                                (Number(price) || 0);

                            if (nativeValue < 0.01) return null;

                            return (
                              <div
                                key={sym}
                                className="flex justify-between text-xs"
                              >
                                <span className="text-slate-400">{sym}</span>
                                <span className="mono text-slate-300">
                                  {ASSET_META[sym].currency === "USD"
                                    ? "$"
                                    : "E£"}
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

                {/* Monthly contributions */}
                {history.map((m, idx) => {
                  const open = expandedMonth === idx;
                  const d = new Date(m.date);
                  const roiData = calculateROIForMonth(
                    history,
                    idx,
                    prices,
                    egpPerUsd,
                    initialHoldingsSnapshot,
                    initialInvestmentEGP,
                  );

                  return (
                    <div
                      key={idx}
                      className="rounded-xl border border-slate-800 bg-slate-900/60 overflow-hidden"
                    >
                      <button
                        onClick={() => setExpandedMonth(open ? null : idx)}
                        className="w-full flex items-center justify-between px-4 py-3 text-sm"
                      >
                        <span className="flex items-center gap-2 text-slate-300">
                          <Clock size={14} className="text-slate-500" />{" "}
                          {d.toLocaleDateString(undefined, {
                            year: "numeric",
                            month: "long",
                            day: "numeric",
                          })}
                        </span>
                        <div className="flex items-center gap-3">
                          {roiData && (
                            <span
                              className={`text-xs font-medium ${roiData.gainLossEGP >= 0 ? "text-emerald-400" : "text-rose-400"}`}
                            >
                              {roiData.gainLossEGP >= 0 ? "+" : ""}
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
                        <div className="px-4 pb-4 space-y-3">
                          <div className="grid grid-cols-2 gap-3">
                            <div className="text-xs">
                              <span className="text-slate-500">Invested</span>
                              <div className="mono text-slate-200 mt-0.5">
                                E£{fmtMoney(roiData?.investedEGP || 0)}
                              </div>
                            </div>
                            <div className="text-xs">
                              <span className="text-slate-500">
                                Current Value
                              </span>
                              <div className="mono text-slate-200 mt-0.5">
                                E£{fmtMoney(roiData?.currentValueEGP || 0)}
                              </div>
                            </div>
                          </div>
                          <div className="border-t border-slate-800 pt-3">
                            <div className="text-slate-500 text-xs mb-1">
                              E£{fmtMoney(m.monthlyEGP)} added · $
                              {fmtMoney(
                                USD_POOL.reduce(
                                  (a, s) => a + n(m.allocation[s]),
                                  0,
                                ),
                              )}{" "}
                              to Binance · E£
                              {fmtMoney(
                                EGP_POOL.reduce(
                                  (a, s) => a + n(m.allocation[s]),
                                  0,
                                ),
                              )}{" "}
                              to Thndr/Safe
                            </div>
                            {ORDER.map((sym) =>
                              n(m.allocation[sym]) > 0.005 ? (
                                <div
                                  key={sym}
                                  className="flex justify-between text-xs"
                                >
                                  <span className="text-slate-400">{sym}</span>
                                  <span className="mono text-slate-300">
                                    {ASSET_META[sym].currency === "USD"
                                      ? "$"
                                      : "E£"}
                                    {fmtMoney(m.allocation[sym])}
                                  </span>
                                </div>
                              ) : null,
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </>
            )}
          </div>
        )}

        {/* Stock Scanner Modal */}
        <StockScannerModal
          isOpen={scannerOpen && reviewStep === "upload"}
          onClose={() => {
            setScannerOpen(false);
            setReviewStep(null);
            setScannedPrices([]);
          }}
          onResults={handleScanResults}
        />

        {/* Review Scanned Prices Modal */}
        {scannerOpen && reviewStep === "review" && (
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
