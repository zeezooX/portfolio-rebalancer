import { Wallet, RefreshCw, Upload } from "lucide-react";
import { USD_POOL } from "../constants/assets";
import { NumField } from "./NumField";

export function Onboarding({
  holdings,
  prices,
  setQty,
  setCashValue,
  setPrice,
  egpPerUsd,
  setEgpPerUsd,
  finnhubKey,
  setFinnhubKey,
  priceStatus,
  onRefresh,
  onDone,
  onScanPrices,
}) {
  return (
    <div
      className="min-h-screen bg-slate-950 text-slate-100"
      style={{ fontFamily: "Inter, system-ui, sans-serif" }}
    >
      <style>{`@import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=IBM+Plex+Mono:wght@500;600&display=swap'); .mono { font-family: 'IBM Plex Mono', monospace; }`}</style>
      <div className="max-w-2xl mx-auto px-4 pt-8 pb-24">
        <div className="flex items-center gap-2 mb-1">
          <Wallet size={18} className="text-amber-400" />
          <h1 className="text-lg font-semibold">Set up your portfolio</h1>
        </div>
        <p className="text-sm text-slate-500 mb-6">
          Enter what you currently hold. Crypto prices are pulled live —
          everything else you fill in by hand.
        </p>

        <div className="flex gap-2 mb-5">
          <button
            onClick={onRefresh}
            className="flex items-center gap-1.5 text-xs text-slate-200 hover:text-amber-400 hover:border-amber-400/50 bg-slate-800 border border-slate-700 rounded-full px-3 py-1.5 transition-colors"
          >
            <RefreshCw
              size={13}
              className={priceStatus === "loading" ? "animate-spin" : ""}
            />{" "}
            Fetch live crypto prices
          </button>
          <button
            onClick={onScanPrices}
            className="flex items-center gap-1.5 text-xs text-slate-200 hover:text-emerald-400 hover:border-emerald-400/50 bg-slate-800 border border-slate-700 rounded-full px-3 py-1.5 transition-colors"
          >
            <Upload size={13} />
            Scan prices
          </button>
        </div>

        <div className="space-y-5">
          <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
            <h2 className="text-sm font-medium text-slate-300 mb-3">
              Binance · USD (45% target)
            </h2>
            <label className="block text-xs text-slate-500 mb-3">
              Finnhub API key{" "}
              <span className="text-slate-600">
                (optional, free at finnhub.io — enables live exchange prices)
              </span>
              <input
                type="text"
                value={finnhubKey}
                onChange={(e) => setFinnhubKey(e.target.value)}
                placeholder="paste key here, or leave blank and enter exchange prices manually"
                className="mt-1 w-full bg-slate-800 border border-slate-700 rounded-md px-2 py-1.5 text-sm text-slate-100 focus:outline-none focus:ring-1 focus:ring-amber-400 focus:border-amber-400"
              />
            </label>
            <div className="space-y-3">
              {USD_POOL.map((sym) => (
                <div key={sym} className="grid grid-cols-3 gap-2 items-end">
                  <span className="text-sm font-medium">{sym}</span>
                  <label className="text-xs text-slate-500">
                    Qty
                    <NumField
                      value={holdings[sym].qty}
                      onChange={(v) => setQty(sym, v)}
                      decimals={6}
                    />
                  </label>
                  <label className="text-xs text-slate-500">
                    Price $
                    <NumField
                      value={prices[sym]}
                      onChange={(v) => setPrice(sym, v)}
                      decimals={2}
                    />
                  </label>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
            <h2 className="text-sm font-medium text-slate-300 mb-3">
              Thndr + Safe · EGP (55% target)
            </h2>
            <div className="space-y-3">
              {["BWA", "AZG", "MTF"].map((sym) => (
                <div key={sym} className="grid grid-cols-3 gap-2 items-end">
                  <span className="text-sm font-medium">{sym}</span>
                  <label className="text-xs text-slate-500">
                    Qty
                    <NumField
                      value={holdings[sym].qty}
                      onChange={(v) => setQty(sym, v)}
                      decimals={4}
                    />
                  </label>
                  <label className="text-xs text-slate-500">
                    Price E£
                    <NumField
                      value={prices[sym]}
                      onChange={(v) => setPrice(sym, v)}
                      decimals={2}
                    />
                  </label>
                </div>
              ))}
              <div className="grid grid-cols-3 gap-2 items-end">
                <span className="text-sm font-medium">Safe</span>
                <label className="text-xs text-slate-500 col-span-2">
                  Balance E£
                  <NumField
                    value={holdings.SAFE.value}
                    onChange={(v) => setCashValue("SAFE", v)}
                    decimals={2}
                  />
                </label>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4 flex items-center justify-between">
            <span className="text-sm text-slate-400">USD → EGP rate</span>
            <NumField
              value={egpPerUsd}
              onChange={setEgpPerUsd}
              decimals={2}
              className="w-28"
            />
          </div>

          <button
            onClick={onDone}
            className="w-full bg-amber-500 text-slate-950 font-medium rounded-lg py-2.5 text-sm"
          >
            Start tracking
          </button>
        </div>
      </div>
    </div>
  );
}
