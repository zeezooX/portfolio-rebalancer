import { ASSET_META } from '../constants/assets';
import { colorClasses } from '../styles/colors';
import { fmtMoney, fmtPct } from '../utils/formatters';
import { AllocBar } from './AllocBar';
import { NumField } from './NumField';
import { Pill } from './Pill';

export function PoolCard({
  title,
  targetShare,
  syms,
  holdings,
  prices,
  calc,
  setQty,
  setCashValue,
  setPrice,
  isLive,
  currencySymbol,
}) {
  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-sm font-medium text-slate-300">{title}</h2>
        <span className="text-xs text-slate-500">target {fmtPct(targetShare)}</span>
      </div>
      <div className="space-y-4">
        {syms.map((sym) => {
          const meta = ASSET_META[sym];
          const a = calc.perAsset[sym];
          const cls = colorClasses(meta.color);
          return (
            <div key={sym}>
              <div className="mb-1.5 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className={`h-2 w-2 rounded-full ${cls.dot}`} />
                  <span className="text-sm font-medium">{sym}</span>
                  {isLive(sym) && <Pill tone="emerald">live</Pill>}
                </div>
                <div className="text-right">
                  <div className="mono text-sm">
                    {currencySymbol}
                    {fmtMoney(
                      meta.isCash ? holdings[sym].value : n(holdings[sym].qty) * n(prices[sym])
                    )}
                  </div>
                  <div className="text-xs text-slate-500">{fmtPct(a.currentPct)} of total</div>
                </div>
              </div>
              <AllocBar currentPct={a.currentPct} targetPct={meta.weight} color={meta.color} />
              <div className="mt-2 flex gap-2">
                {meta.isCash ? (
                  <label className="flex-1 text-xs text-slate-500">
                    Balance
                    <NumField
                      value={holdings[sym].value}
                      onChange={(v) => setCashValue(sym, v)}
                      decimals={2}
                    />
                  </label>
                ) : (
                  <>
                    <label className="flex-1 text-xs text-slate-500">
                      Qty held {meta.wholeSharesOnly ? '(whole shares)' : ''}
                      <NumField
                        value={holdings[sym].qty}
                        onChange={(v) => setQty(sym, v)}
                        decimals={meta.wholeSharesOnly ? 0 : 6}
                      />
                    </label>
                    <label className="flex-1 text-xs text-slate-500">
                      Price ({currencySymbol})
                      <NumField
                        value={prices[sym]}
                        onChange={(v) => setPrice(sym, v)}
                        decimals={2}
                      />
                    </label>
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function n(v) {
  return Number.isFinite(v) ? v : 0;
}
