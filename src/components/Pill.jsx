export function Pill({ children, tone = 'slate' }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full bg-${tone}-500/10 text-${tone}-400 px-2 py-0.5 text-xs font-medium`}
    >
      {children}
    </span>
  );
}
