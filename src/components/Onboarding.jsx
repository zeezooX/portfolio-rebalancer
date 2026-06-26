import { HardDriveUpload, RefreshCw, Upload, Wallet } from 'lucide-react';

import { ASSET_META, EGP_POOL, USD_POOL } from '../constants/assets';
import { fmtPct } from '../utils/formatters';
import { NumField } from './NumField';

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
  importData,
  setImportStatus,
}) {
  return (
    <div
      className="min-h-screen bg-slate-950 text-slate-100"
      style={{ fontFamily: 'Inter, system-ui, sans-serif' }}
    >
      <style>{`@import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&family=IBM+Plex+Mono:wght@500;600&display=swap'); .mono { font-family: 'IBM Plex Mono', monospace; }`}</style>
      <div className="mx-auto max-w-2xl px-4 pt-8 pb-24">
        <div className="mb-1 flex items-center gap-2">
          <Wallet size={18} className="text-amber-400" />
          <h1 className="text-lg font-semibold">Set up your portfolio</h1>
        </div>
        <p className="mb-6 text-sm text-slate-500">
          Enter what you currently hold. USD asset prices are pulled live — everything else you fill
          in by hand.
        </p>

        <div className="mb-5 flex gap-2">
          <button
            onClick={onRefresh}
            className="flex items-center gap-1.5 rounded-full border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs text-slate-200 transition-colors hover:border-amber-400/50 hover:text-amber-400"
          >
            <RefreshCw size={13} className={priceStatus === 'loading' ? 'animate-spin' : ''} />{' '}
            Fetch live prices
          </button>
          <button
            onClick={onScanPrices}
            className="flex items-center gap-1.5 rounded-full border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs text-slate-200 transition-colors hover:border-emerald-400/50 hover:text-emerald-400"
          >
            <Upload size={13} />
            Scan prices
          </button>
          <label className="ml-auto flex items-center gap-1.5 rounded-full border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs text-slate-200 transition-colors hover:border-cyan-400/50 hover:text-cyan-400">
            <HardDriveUpload size={12} /> Import data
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
        </div>

        <div className="space-y-5">
          <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
            <h2 className="mb-3 text-sm font-medium text-slate-300">
              Binance · USD ({fmtPct(USD_POOL.reduce((a, s) => a + ASSET_META[s].weight, 0))}{' '}
              target)
            </h2>
            <label className="mb-3 block text-xs text-slate-500">
              Finnhub API key{' '}
              <span className="text-slate-600">
                (optional, free at finnhub.io — enables live exchange prices)
              </span>
              <input
                type="text"
                value={finnhubKey}
                onChange={(e) => setFinnhubKey(e.target.value)}
                placeholder="paste key here, or leave blank and enter exchange prices manually"
                className="mt-1 w-full rounded-md border border-slate-700 bg-slate-800 px-2 py-1.5 text-sm text-slate-100 focus:border-amber-400 focus:ring-1 focus:ring-amber-400 focus:outline-none"
              />
            </label>
            <div className="space-y-3">
              {USD_POOL.map((sym) => (
                <div key={sym} className="grid grid-cols-3 items-end gap-2">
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
                    <NumField value={prices[sym]} onChange={(v) => setPrice(sym, v)} decimals={2} />
                  </label>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
            <h2 className="mb-3 text-sm font-medium text-slate-300">
              Thndr + Safe · EGP ({fmtPct(EGP_POOL.reduce((a, s) => a + ASSET_META[s].weight, 0))}{' '}
              target)
            </h2>
            <div className="space-y-3">
              {EGP_POOL.filter((ticker) => ticker !== 'SAFE').map((sym) => (
                <div key={sym} className="grid grid-cols-3 items-end gap-2">
                  <span className="text-sm font-medium">{sym}</span>
                  <label className="text-xs text-slate-500">
                    Qty {ASSET_META[sym].wholeSharesOnly ? '(whole)' : ''}
                    <NumField
                      value={holdings[sym].qty}
                      onChange={(v) => setQty(sym, v)}
                      decimals={ASSET_META[sym].wholeSharesOnly ? 0 : 4}
                    />
                  </label>
                  <label className="text-xs text-slate-500">
                    Price E£
                    <NumField value={prices[sym]} onChange={(v) => setPrice(sym, v)} decimals={2} />
                  </label>
                </div>
              ))}
              <div className="grid grid-cols-3 items-end gap-2">
                <span className="text-sm font-medium">Safe</span>
                <label className="col-span-2 text-xs text-slate-500">
                  Balance E£
                  <NumField
                    value={holdings.SAFE.value}
                    onChange={(v) => setCashValue('SAFE', v)}
                    decimals={2}
                  />
                </label>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between rounded-xl border border-slate-800 bg-slate-900/60 p-4">
            <span className="text-sm text-slate-400">USD → EGP rate</span>
            <NumField value={egpPerUsd} onChange={setEgpPerUsd} decimals={2} className="w-28" />
          </div>

          <button
            onClick={onDone}
            className="w-full rounded-lg bg-amber-500 py-2.5 text-sm font-medium text-slate-950"
          >
            Start tracking
          </button>
        </div>
      </div>
    </div>
  );
}
