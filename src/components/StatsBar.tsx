import type { DashboardStats } from "../types";

export function StatsBar({ stats }: { stats: DashboardStats | null }) {
  if (!stats) return null;

  const items = [
    { label: "Packed today", value: stats.packedScansToday, tone: "text-signal-green" },
    { label: "Duplicates caught", value: stats.duplicateScansToday, tone: "text-signal-red" },
    { label: "Unpacked", value: stats.unpackedCount, tone: "text-signal-amber" },
    { label: "Total orders", value: stats.totalOrders, tone: "text-mist-100" },
  ];

  return (
    <div className="grid grid-cols-4 gap-2 border-b border-ink-700 bg-ink-900 px-3 py-2.5">
      {items.map((item) => (
        <div key={item.label} className="flex flex-col items-center">
          <span className={`font-display text-lg font-bold leading-tight ${item.tone}`}>
            {item.value}
          </span>
          <span className="text-center text-[10px] leading-tight text-mist-300">
            {item.label}
          </span>
        </div>
      ))}
    </div>
  );
}
