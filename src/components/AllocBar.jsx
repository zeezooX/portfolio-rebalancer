import { colorClasses } from "../styles/colors";

export function AllocBar({ currentPct, targetPct, color }) {
  const cls = colorClasses(color);
  const cur = Math.max(0, Math.min(currentPct, 1));
  const tgt = Math.max(0, Math.min(targetPct, 1));
  const over = currentPct > targetPct + 0.005;
  return (
    <div className="relative h-2 w-full rounded-full bg-slate-800 overflow-hidden">
      <div
        className={`absolute inset-y-0 left-0 ${cls.bar} ${over ? "opacity-60" : ""} rounded-full`}
        style={{ width: `${cur * 100}%` }}
      />
      <div
        className="absolute inset-y-0 w-px bg-slate-300"
        style={{ left: `${tgt * 100}%` }}
      />
    </div>
  );
}
