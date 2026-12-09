import { AlertTriangle, ArrowRight, Check, ChevronDown } from "lucide-react";
import { timeLabel } from "@/lib/date";
import type { Job } from "@/lib/dispatch/types";
import { findConflict } from "../schedule.helpers";

type Props = {
  /** Incoming jobcards waiting for review on the selected day. */
  pendingJobs: Job[];
  /** All jobs of the selected day (used to find the jobcard each alert clashes with). */
  dayJobs: Job[];
  open: boolean;
  onToggle: () => void;
  onSelectJob: (job: Job) => void;
};

/** Right-hand panel listing incoming jobcards that clash with an existing slot. */
export function DoubleBookedPanel({ pendingJobs, dayJobs, open, onToggle, onSelectJob }: Props) {
  return (
    <aside className="overflow-hidden rounded-xl border border-border bg-card">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="flex w-full items-center justify-between border-b border-border px-4 py-4 text-left"
      >
        <span>
          <span className="flex items-center gap-2 text-sm font-semibold">
            <span className="alert-icon">
              <AlertTriangle size={15} />
            </span>
            Double-booked
          </span>
          <span className="mt-1 block text-[11px] text-muted-foreground">Incoming jobcards to review</span>
        </span>
        <span className="flex items-center gap-3">
          <span className="alert-count">{pendingJobs.length}</span>
          <ChevronDown
            size={15}
            className={`text-muted-foreground transition-transform ${open ? "" : "-rotate-90"}`}
          />
        </span>
      </button>
      {open && (
        <div>
          <div className="space-y-3 p-3">
            {pendingJobs.length ? (
              pendingJobs.map((alert) => (
                <button key={alert.id} onClick={() => onSelectJob(alert)} className="alert-card w-full text-left">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-foreground">{alert.id}</span>
                    <span className="pending-pill">Needs review</span>
                  </div>
                  <div className="mt-3 grid grid-cols-2 gap-y-2 text-[11px]">
                    <span className="text-muted-foreground">Requested time</span>
                    <span className="text-right font-medium">{timeLabel(alert.time)}</span>
                    <span className="text-muted-foreground">Technician</span>
                    <span className="text-right font-medium">{alert.technician}</span>
                    <span className="text-muted-foreground">Location</span>
                    <span className="text-right font-medium">{alert.location}</span>
                  </div>
                  <div className="mt-3 rounded-md bg-rose-50 px-2.5 py-2 text-[10px] leading-relaxed text-rose-800">
                    <b>Conflict:</b> Slot already taken
                    <br />
                    <b>Existing jobcard:</b> {findConflict(alert, dayJobs)?.id || "—"}
                  </div>
                  <div className="mt-3 flex items-center justify-between text-[10px] font-semibold text-primary">
                    Review alert <ArrowRight size={12} />
                  </div>
                </button>
              ))
            ) : (
              <div className="px-4 py-10 text-center">
                <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
                  <Check size={18} />
                </div>
                <p className="mt-3 text-xs font-semibold">No conflicts to review</p>
                <p className="mt-1 text-[10px] text-muted-foreground">New alerts will appear here.</p>
              </div>
            )}
          </div>
          <div className="border-t border-border px-4 py-3 text-[10px] text-muted-foreground">
            Original assignments are always preserved.
          </div>
        </div>
      )}
    </aside>
  );
}
