/**
 * Groups history entries by calendar month (year + month), newest first.
 * Each returned group keeps the original index of every entry in the
 * un-grouped `history` array (as `idx`), since ROI calculations key off
 * that index.
 */
export function groupHistoryByMonth(history) {
  const map = new Map();

  history.forEach((entry, idx) => {
    const d = new Date(entry.date);
    const key = `${d.getFullYear()}-${String(d.getMonth()).padStart(2, '0')}`;
    if (!map.has(key)) {
      map.set(key, {
        key,
        year: d.getFullYear(),
        month: d.getMonth(),
        label: d.toLocaleDateString(undefined, { year: 'numeric', month: 'long' }),
        entries: [],
      });
    }
    map.get(key).entries.push({ ...entry, idx });
  });

  return Array.from(map.values())
    .map((group) => ({
      ...group,
      entries: group.entries.sort((a, b) => new Date(b.date) - new Date(a.date)),
    }))
    .sort((a, b) => (b.year !== a.year ? b.year - a.year : b.month - a.month));
}
