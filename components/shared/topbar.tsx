import { AlertTriangle } from "lucide-react";
import { CURRENT_USER } from "@/lib/dispatch/app-config";

/** Sticky header: breadcrumb on the left; connection status, alerts bell and user avatar on the right. */
export function Topbar({
  section,
  alertCount,
  onAlertsClick,
}: {
  section: string;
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
        <div className="flex items-center gap-2 rounded-full bg-emerald-50 px-3 py-1.5 text-[11px] font-medium text-emerald-700">
          <span className="live-dot" /> Connected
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
