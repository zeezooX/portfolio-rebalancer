export function Pill({ children, tone = "slate" }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full bg-${tone}-500/10 text-${tone}-400 text-xs px-2 py-0.5 font-medium`}
    >
      {children}
    </span>
  );
}
