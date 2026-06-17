import { TrendingUp, TrendingDown } from "lucide-react";
import { calculateOverallROI } from "../utils/roi";
import { fmtMoney, fmtPct, n } from "../utils/formatters";

export function OverallROISection({
  holdings,
  prices,
  egpPerUsd,
  history,
  initialInvestmentEGP,
}) {
  const totalInvestedEGP =
    history.reduce((sum, m) => sum + n(m.monthlyEGP), 0) +
    n(initialInvestmentEGP || 0);
  const roi = calculateOverallROI(
    holdings,
    prices,
    egpPerUsd,
    totalInvestedEGP,
  );

  const isPositive = roi.gainLossEGP >= 0;
  const TrendIcon = isPositive ? TrendingUp : TrendingDown;
  const trendColor = isPositive ? "text-emerald-400" : "text-rose-400";

  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-sm font-medium text-slate-300">
          Overall Portfolio Performance
        </h2>
        <div
          className={`flex items-center gap-1.5 ${trendColor} bg-slate-800 rounded-full px-2.5 py-1 text-sm font-semibold`}
        >
          <TrendIcon className="h-4 w-4" />
          {fmtPct(Math.abs(roi.roiPercent) / 100)}
        </div>
      </div>

      <div className="grid grid-cols-3 gap-4">
        <div>
          <div className="text-xs text-slate-500 mb-1">Total Invested</div>
          <div className="mono text-lg text-slate-200">
            E£{fmtMoney(roi.investedEGP)}
          </div>
          <div className="text-xs text-slate-600">
            ${fmtMoney(roi.investedUSD)}
          </div>
        </div>
        <div>
          <div className="text-xs text-slate-500 mb-1">Current Value</div>
          <div className="mono text-lg text-slate-100">
            E£{fmtMoney(roi.currentValueEGP)}
          </div>
          <div className="text-xs text-slate-600">
            ${fmtMoney(roi.currentValueUSD)}
          </div>
        </div>
        <div>
          <div className="text-xs text-slate-500 mb-1">Total Gain/Loss</div>
          <div
            className={`mono text-lg ${isPositive ? "text-emerald-400" : "text-rose-400"}`}
          >
            {isPositive ? "+" : ""}E£{fmtMoney(roi.gainLossEGP)}
          </div>
          <div
            className={`text-xs ${isPositive ? "text-emerald-600" : "text-rose-600"}`}
          >
            {isPositive ? "+" : ""}${fmtMoney(roi.gainLossUSD)}
          </div>
        </div>
      </div>
    </div>
  );
}
