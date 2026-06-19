export function n(v) {
  return Number.isFinite(v) ? v : 0;
}

export function fmtMoney(v, decimals = 2) {
  if (!Number.isFinite(v)) return '—';
  return v.toLocaleString(undefined, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

export function fmtQty(v, decimals = 4) {
  if (!Number.isFinite(v)) return '—';
  return v.toLocaleString(undefined, {
    minimumFractionDigits: 0,
    maximumFractionDigits: decimals,
  });
}

export function fmtPct(v) {
  if (!Number.isFinite(v)) return '—';
  return (v * 100).toFixed(1) + '%';
}
