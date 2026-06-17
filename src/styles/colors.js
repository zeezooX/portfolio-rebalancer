export function colorClasses(color) {
  const classes = {
    amber: { dot: "bg-amber-500", bar: "bg-amber-500", text: "text-amber-400" },
    yellow: {
      dot: "bg-yellow-500",
      bar: "bg-yellow-500",
      text: "text-yellow-400",
    },
    orange: {
      dot: "bg-orange-500",
      bar: "bg-orange-500",
      text: "text-orange-400",
    },
    violet: {
      dot: "bg-violet-500",
      bar: "bg-violet-500",
      text: "text-violet-400",
    },
    emerald: {
      dot: "bg-emerald-500",
      bar: "bg-emerald-500",
      text: "text-emerald-400",
    },
    teal: { dot: "bg-teal-500", bar: "bg-teal-500", text: "text-teal-400" },
    green: { dot: "bg-green-500", bar: "bg-green-500", text: "text-green-400" },
    slate: { dot: "bg-slate-500", bar: "bg-slate-500", text: "text-slate-400" },
  };
  return (
    classes[color] || {
      dot: "bg-slate-500",
      bar: "bg-slate-500",
      text: "text-slate-400",
    }
  );
}
