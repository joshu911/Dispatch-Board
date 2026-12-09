"use client";

import { Activity, CalendarDays, Wrench, X } from "lucide-react";
import { useState } from "react";
import { StatusPill, useToast } from "@/components/shared";
import { fmtDate, timeLabel } from "@/lib/date";
import type { Job, Technician } from "@/lib/dispatch/types";
import { statusTone } from "../schedule.helpers";

type Props = {
  job: Job;
  technicians: Technician[];
  onClose: () => void;
  /** Saves a change; resolves true when it worked. */
  onUpdate: (patch: Partial<Job>) => Promise<boolean>;
};

const joinParts = (...parts: (string | undefined)[]) => parts.filter(Boolean).join(" · ");

/** Slide-in panel with the full jobcard, inline editing and the reassign / reschedule / cancel actions. */
export function JobDetailDrawer({ job, technicians, onClose, onUpdate }: Props) {
  const { showToast } = useToast();
  const [editMode, setEditMode] = useState(false);

  const details: [string, string][] = [
    ["Client", job.client],
    ["Service type", job.service],
    ["Technician", job.technician],
    ["Schedule date", fmtDate(job.date)],
    ["Start time", timeLabel(job.time)],
    ["Expected duration", `${job.duration} minutes`],
    ["Location", job.location],
    ["Created from", job.source],
  ];

  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-slate-950/25" onClick={onClose}>
      <aside
        className="detail-drawer h-full w-full max-w-[450px] overflow-y-auto bg-card shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-border px-6 py-5">
          <div>
            <div className="text-[10px] font-semibold uppercase tracking-[.14em] text-muted-foreground">
              Jobcard details
            </div>
            <h2 className="mt-1 text-lg font-semibold">{job.id}</h2>
          </div>
          <button onClick={onClose} className="icon-button" aria-label="Close details">
            <X size={17} />
          </button>
        </div>
        <div className="space-y-6 p-6">
          <div className="flex items-center justify-between">
            <StatusPill tone={statusTone(job.status)}>{job.status}</StatusPill>
            <button onClick={() => setEditMode(!editMode)} className="text-xs font-semibold text-primary">
              {editMode ? "Done editing" : "Edit details"}
            </button>
          </div>
          {editMode && (
            <div className="rounded-lg border border-border bg-slate-50 p-4">
              <label className="text-xs font-medium">
                Assigned technician
                <select
                  value={job.technician}
                  onChange={(e) => onUpdate({ technician: e.target.value })}
                  className="control-input mt-2 w-full"
                >
                  {technicians.map((t) => (
                    <option key={t.name}>{t.name}</option>
                  ))}
                </select>
              </label>
              <div className="mt-4 grid grid-cols-2 gap-3">
                <label className="text-xs font-medium">
                  Date
                  <input
                    type="date"
                    value={job.date}
                    onChange={(e) => onUpdate({ date: e.target.value })}
                    className="control-input mt-2 w-full"
                  />
                </label>
                <label className="text-xs font-medium">
                  Start time
                  <input
                    type="time"
                    value={job.time}
                    onChange={(e) => onUpdate({ time: e.target.value })}
                    className="control-input mt-2 w-full"
                  />
                </label>
              </div>
            </div>
          )}
          <div className="grid grid-cols-2 gap-x-5 gap-y-5">
            {details.map(([label, value]) => (
              <div key={label}>
                <div className="text-[10px] text-muted-foreground">{label}</div>
                <div className="mt-1 text-xs font-medium">{value}</div>
              </div>
            ))}
          </div>
          <div>
            <div className="text-[10px] text-muted-foreground">Notes</div>
            <p className="mt-1 rounded-lg bg-slate-50 p-3 text-xs leading-relaxed">{job.notes}</p>
          </div>
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold">
              <Activity size={14} className="text-primary" />
              Activity history
            </div>
            <div className="mt-3 border-l border-border pl-4">
              <div className="text-[11px] font-medium">Jobcard received</div>
              <div className="mt-1 text-[10px] text-muted-foreground">{joinParts(job.source, job.receivedAt)}</div>
              {(job.assignedBy || job.assignedAt) && (
                <>
                  <div className="mt-3 text-[11px] font-medium">Assigned to {job.technician}</div>
                  <div className="mt-1 text-[10px] text-muted-foreground">
                    {joinParts(job.assignedBy, job.assignedAt)}
                  </div>
                </>
              )}
            </div>
          </div>
          <div className="border-t border-border pt-5">
            <div className="mb-3 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Actions</div>
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => {
                  setEditMode(true);
                  showToast("Edit assignment details above");
                }}
                className="secondary-button"
              >
                <Wrench size={14} /> Reassign
              </button>
              <button
                onClick={() => {
                  setEditMode(true);
                  showToast("Choose a new date or time above");
                }}
                className="secondary-button"
              >
                <CalendarDays size={14} /> Reschedule
              </button>
              <button
                onClick={async () => {
                  if (await onUpdate({ status: "Cancelled" })) onClose();
                }}
                className="secondary-button col-span-2 text-rose-700"
              >
                <X size={14} /> Cancel jobcard
              </button>
            </div>
          </div>
        </div>
      </aside>
    </div>
  );
}
