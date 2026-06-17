import { useState, useEffect, useRef } from "react";

export function NumField({
  value,
  onChange,
  decimals = 2,
  suffix,
  className = "",
}) {
  const [local, setLocal] = useState(String(value ?? 0));
  const prevValueRef = useRef(value);

  useEffect(() => {
    if (value !== prevValueRef.current && Number.isFinite(value)) {
      setLocal(String(value));
      prevValueRef.current = value;
    }
  }, [value]);

  return (
    <div className={`flex items-center gap-1 ${className}`}>
      <input
        type="number"
        inputMode="decimal"
        value={local}
        onChange={(e) => setLocal(e.target.value)}
        onBlur={() => {
          const v = parseFloat(local);
          onChange(Number.isFinite(v) ? v : 0);
        }}
        className="w-full bg-slate-800 border border-slate-700 rounded-md px-2 py-1 text-sm text-slate-100 focus:outline-none focus:ring-1 focus:ring-amber-400 focus:border-amber-400"
        step={decimals === 0 ? 1 : 1 / Math.pow(10, decimals)}
      />
      {suffix ? (
        <span className="text-xs text-slate-500 w-10">{suffix}</span>
      ) : null}
    </div>
  );
}
