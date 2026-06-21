import { Check, X } from 'lucide-react';

import { ASSET_META, ORDER } from '../constants/assets';
import { fmtMoney, fmtQty, n } from '../utils/formatters';
import { NumField } from './NumField';

/**
 * Shown after the user reviews the suggested split for the month. Lets them
 * customize the actual buy price per asset (defaults to current price) and
 * apply a purchase fee % per asset (defaults to 0) before confirming.
 */
export function FinalizePurchase({
  draft,
  buyPrices,
  setBuyPrices,
  assetFees,
  setAssetFees,
  onCancel,
  onConfirm,
}) {
  const activeSyms = ORDER.filter((sym) => n(draft[sym]) > 0.005);

  return (
    <div className="space-y-3 rounded-xl border border-slate-800 bg-slate-900/60 p-4">
      <h3 className="text-sm font-medium text-slate-300">Finalize purchase</h3>
      <p className="text-xs text-slate-500">
        Adjust buy prices or add a purchase fee if they differ from the live quote. Thndr (EGP)
        assets are always bought in whole shares.
      </p>

      <div className="space-y-3">
        {activeSyms.map((sym) => {
          const meta = ASSET_META[sym];
          const fee = n(assetFees[sym]);
          const amount = n(draft[sym]);
          const netAmount = amount * (1 - fee / 100);

          if (meta.isCash) {
            return (
              <div key={sym} className="rounded-lg border border-slate-800 p-3">
                <div className="mb-2 flex items-center justify-between text-sm">
                  <span className="font-medium">{sym}</span>
                  <span className="text-xs text-slate-500">E£{fmtMoney(amount)} allocated</span>
                </div>
                <label className="block text-xs text-slate-500">
                  Fee %
                  <NumField
                    value={assetFees[sym] ?? 0}
                    onChange={(v) => setAssetFees((f) => ({ ...f, [sym]: v }))}
                    decimals={2}
                    className="mt-1"
                  />
                </label>
                <p className="mt-2 text-xs text-slate-500">Net deposit: E£{fmtMoney(netAmount)}</p>
              </div>
            );
          }

          const buyPrice = n(buyPrices[sym]);
          let qty = buyPrice > 0 ? netAmount / buyPrice : 0;
          if (meta.wholeSharesOnly) qty = Math.floor(qty);

          return (
            <div key={sym} className="rounded-lg border border-slate-800 p-3">
              <div className="mb-2 flex items-center justify-between text-sm">
                <span className="font-medium">{sym}</span>
                <span className="text-xs text-slate-500">
                  {meta.currency === 'USD' ? '$' : 'E£'}
                  {fmtMoney(amount)} allocated
                </span>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <label className="text-xs text-slate-500">
                  Buy price ({meta.currency === 'USD' ? '$' : 'E£'})
                  <NumField
                    value={buyPrices[sym]}
                    onChange={(v) => setBuyPrices((b) => ({ ...b, [sym]: v }))}
                    decimals={2}
                  />
                </label>
                <label className="text-xs text-slate-500">
                  Fee %
                  <NumField
                    value={assetFees[sym] ?? 0}
                    onChange={(v) => setAssetFees((f) => ({ ...f, [sym]: v }))}
                    decimals={2}
                  />
                </label>
              </div>
              <p className="mt-2 text-xs text-slate-500">
                ≈ {fmtQty(qty, meta.wholeSharesOnly ? 0 : 6)} shares
                {meta.wholeSharesOnly ? ' (whole shares only)' : ''}
              </p>
            </div>
          );
        })}
      </div>

      <div className="flex gap-2 pt-1">
        <button
          onClick={onCancel}
          className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-slate-800 py-2.5 text-sm font-medium text-slate-300"
        >
          <X size={16} /> Back
        </button>
        <button
          onClick={onConfirm}
          className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-emerald-500 py-2.5 text-sm font-medium text-slate-950"
        >
          <Check size={16} /> Confirm purchase
        </button>
      </div>
    </div>
  );
}
