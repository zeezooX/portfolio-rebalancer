import { ASSET_META } from '../constants/assets';
import { colorClasses } from '../styles/colors';
import { fmtMoney, fmtQty, n } from '../utils/formatters';
import { NumField } from './NumField';

export function AllocationTable({ title, syms, draft, prices, setDraft, currencySymbol, budget }) {
  const sum = syms.reduce((a, s) => a + n(draft[s]), 0);
  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
      <div className="mb-3 flex items-center justify-between">
        <h3 className="text-sm font-medium text-slate-300">{title}</h3>
        <span
          className={`mono text-xs ${Math.abs(sum - budget) > 0.5 ? 'text-amber-400' : 'text-slate-500'}`}
        >
          {currencySymbol}
          {fmtMoney(sum)} / {currencySymbol}
          {fmtMoney(budget)}
        </span>
      </div>
      <div className="space-y-3">
        {syms.map((sym) => {
          const meta = ASSET_META[sym];
          const cls = colorClasses(meta.color);
          const rawQty = !meta.isCash && prices[sym] > 0 ? n(draft[sym]) / prices[sym] : null;
          const qty = rawQty !== null && meta.wholeSharesOnly ? Math.floor(rawQty) : rawQty;
          return (
            <div key={sym} className="flex items-center gap-3">
              <span className={`h-2 w-2 rounded-full ${cls.dot} shrink-0`} />
              <span className="w-12 text-sm">{sym}</span>
              <NumField
                value={draft[sym]}
                onChange={(v) => setDraft((d) => ({ ...d, [sym]: v }))}
                decimals={2}
                className="flex-1"
              />
              <span className="w-20 text-right text-xs text-slate-500">
                {qty !== null ? `≈ ${fmtQty(qty, meta.wholeSharesOnly ? 0 : 5)}` : ''}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
