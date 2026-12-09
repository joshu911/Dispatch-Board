import type { LucideIcon } from "lucide-react";

/** Small summary tile: icon, label, big number and a muted detail. */
export function StatCard({
  icon: Icon,
  label,
  value,
  detail,
  size = "default",
}: {
  icon: LucideIcon;
  label: string;
  value: string | number;
  detail: string;
  size?: "default" | "compact";
}) {
  const compact = size === "compact";
  return (
    <div className="summary-card">
      <span className="summary-icon">
        <Icon size={compact ? 16 : 17} />
      </span>
      <div className="mt-3 text-xs text-muted-foreground">{label}</div>
      <div className={compact ? "mt-1 text-xl font-semibold" : "mt-1 flex items-baseline gap-2"}>
        <span className={compact ? "" : "text-[22px] font-semibold tracking-tight"}>{value}</span>
        <span className={compact ? "ml-2 text-xs font-normal text-muted-foreground" : "text-[10px] text-muted-foreground"}>
          {detail}
        </span>
      </div>
    </div>
  );
}
