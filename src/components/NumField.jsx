import { useEffect, useRef, useState } from 'react';

export function NumField({ value, onChange, decimals = 2, suffix, className = '' }) {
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
          const num = Number.isFinite(v) ? v : 0;
          // decimals === 0 means "whole units only" (e.g. Thndr shares)
          onChange(decimals === 0 ? Math.round(num) : num);
        }}
        className="w-full rounded-md border border-slate-700 bg-slate-800 px-2 py-1 text-sm text-slate-100 focus:border-amber-400 focus:ring-1 focus:ring-amber-400 focus:outline-none"
        step={decimals === 0 ? 1 : 1 / Math.pow(10, decimals)}
      />
      {suffix ? <span className="w-10 text-xs text-slate-500">{suffix}</span> : null}
    </div>
  );
}
