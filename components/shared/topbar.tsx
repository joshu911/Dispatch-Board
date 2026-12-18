import { AlertTriangle } from "lucide-react";
import { CURRENT_USER } from "@/lib/dispatch/app-config";
import type { LiveStatus } from "@/lib/dispatch/use-live-updates";

/** Pill text and colours for each state of the live connection. */
const CONNECTION = {
  live: { label: "Live", pill: "bg-emerald-50 text-emerald-700", dot: "live-dot" },
  connecting: { label: "Connecting…", pill: "bg-slate-100 text-slate-600", dot: "live-dot dot-waiting" },
  reconnecting: { label: "Reconnecting…", pill: "bg-amber-50 text-amber-700", dot: "live-dot dot-warning" },
} as const;

/** Sticky header: breadcrumb on the left; live connection status, alerts bell and user avatar on the right. */
export function Topbar({
  section,
  alertCount,
  onAlertsClick,
  connection,
}: {
  section: string;
  connection: LiveStatus;
  alertCount: number;
  onAlertsClick: () => void;
}) {
  return (
    <header className="sticky top-0 z-10 flex h-[70px] items-center justify-between border-b border-border bg-card/95 px-8 backdrop-blur">
      <div className="flex items-center gap-3 text-xs text-muted-foreground">
        <span>Operations</span>
        <span className="text-border">/</span>
        <span className="font-semibold text-foreground">{section}</span>
      </div>
      <div className="flex items-center gap-3">
        <div
          role="status"
          title={connection === "live" ? "Changes appear here as they happen" : "Changes will appear once reconnected"}
          className={`flex items-center gap-2 rounded-full px-3 py-1.5 text-[11px] font-medium ${CONNECTION[connection].pill}`}
        >
          <span className={CONNECTION[connection].dot} /> {CONNECTION[connection].label}
        </div>
        <button className="icon-button" aria-label="Notifications" onClick={onAlertsClick}>
          <span className="relative">
            <AlertTriangle size={17} />
            {alertCount > 0 && <i className="notification-dot" />}
          </span>
        </button>
        <div className="header-avatar">{CURRENT_USER.initials}</div>
      </div>
    </header>
  );
}
