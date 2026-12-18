"use client";

import { Activity, AlertTriangle, CalendarDays, Wrench, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { StatusPill } from "@/components/shared";
import { fmtDate, fmtTimestamp, timeLabel } from "@/lib/date";
import type { Job, JobChanges, Technician } from "@/lib/dispatch/types";
import { conflictReason, statusTone } from "../schedule.helpers";

type Props = {
  job: Job;
  technicians: Technician[];
  onClose: () => void;
  /** Saves changes made on top of `baseVersion`; resolves true when it worked. */
  onUpdate: (changes: JobChanges, baseVersion: number) => Promise<boolean>;
};

type Draft = { technicianId: string; date: string; time: string; duration: string };

const draftOf = (job: Job): Draft => ({
  technicianId: job.technicianId ?? "",
  date: job.date ?? "",
  time: job.time ?? "",
  duration: String(job.duration),
});

/**
 * Only the fields the dispatcher changed compared with the copy they STARTED editing (`base`),
 * so fields they didn't touch never overwrite someone else's newer values.
 */
function changesFrom(job: Job, draft: Draft): JobChanges {
  const changes: JobChanges = {};
  const techId = draft.technicianId || null;
  if (techId !== job.technicianId) changes.technicianId = techId;
  if ((draft.date || null) !== job.date) changes.date = draft.date || null;
  if ((draft.time || null) !== job.time) changes.time = draft.time || null;
  const minutes = Number(draft.duration);
  if (Number.isInteger(minutes) && minutes !== job.duration) changes.duration = minutes;
  return changes;
}

const joinParts = (...parts: (string | undefined)[]) => parts.filter(Boolean).join(" · ");

/** Slide-in panel with the full jobcard: edit (saved only on Save), schedule, reassign, reschedule, cancel. */
export function JobDetailDrawer({ job, technicians, onClose, onUpdate }: Props) {
  const isPending = job.status === "Pending";
  const isClosed = job.status === "Cancelled" || job.status === "Completed";

  const [editing, setEditing] = useState(isPending);
  // The copy of the jobcard the current edit started from. If the live jobcard moves on
  // (someone else saved), saving is refused and the dispatcher is told — never silently overwritten.
  const [base, setBase] = useState<Job>(job);
  const [draft, setDraft] = useState<Draft>(() => draftOf(job));
  const [saving, setSaving] = useState(false);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Escape closes the drawer (or backs out of the cancel question first).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (confirmCancel) setConfirmCancel(false);
      else onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [confirmCancel, onClose]);

  const changes = changesFrom(base, draft);
  const hasChanges = Object.keys(changes).length > 0;
  const changedMeanwhile = editing && job.version !== base.version;
  const warning = conflictReason(job);

  // Technician picker grouped by location, so 60+ names stay easy to scan.
  const techGroups = useMemo(() => {
    const groups = new Map<string, Technician[]>();
    for (const t of technicians) groups.set(t.location, [...(groups.get(t.location) ?? []), t]);
    return Array.from(groups);
  }, [technicians]);

  const set = (field: keyof Draft) => (value: string) => {
    setFormError(null);
    setDraft((d) => ({ ...d, [field]: value }));
  };

  const startEditing = () => {
    setBase(job);
    setDraft(draftOf(job));
    setFormError(null);
    setEditing(true);
  };

  const save = async (alsoSchedule: boolean) => {
    const minutes = Number(draft.duration);
    if (!Number.isInteger(minutes) || minutes < 1 || minutes > 720) {
      setFormError("Duration must be between 1 and 720 minutes.");
      return;
    }
    if (alsoSchedule && (!draft.technicianId || !draft.date || !draft.time)) {
      setFormError("Choose a technician, date and start time to schedule this job.");
      return;
    }
    const toSave: JobChanges = alsoSchedule ? { ...changes, status: "Scheduled" } : changes;
    if (Object.keys(toSave).length === 0) {
      setEditing(false);
      return;
    }
    setSaving(true);
    const saved = await onUpdate(toSave, base.version);
    setSaving(false);
    if (saved) setEditing(false);
  };

  const cancelJob = async () => {
    setSaving(true);
    const saved = await onUpdate({ status: "Cancelled" }, job.version);
    setSaving(false);
    if (saved) onClose();
  };

  const details: [string, string][] = [
    ["Client", job.client || "—"],
    ["Service type", job.service],
    ["Technician", job.technician || "Unassigned"],
    ["Schedule date", job.date ? fmtDate(job.date) : "Not set"],
    ["Start time", job.time ? timeLabel(job.time) : "Not set"],
    ["Expected duration", `${job.duration} minutes`],
    ["Location", job.location || "—"],
    ["Created from", job.source || "—"],
  ];

  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-slate-950/25" onClick={onClose}>
      <aside
        className="detail-drawer h-full w-full max-w-[450px] overflow-y-auto bg-card shadow-2xl"
        onClick={(e) => e.stopPropagation()}
        aria-label={`Jobcard ${job.ref}`}
      >
        <div className="flex items-center justify-between border-b border-border px-6 py-5">
          <div>
            <div className="text-[10px] font-semibold uppercase tracking-[.14em] text-muted-foreground">
              Jobcard details
            </div>
            <h2 className="mt-1 text-lg font-semibold">{job.ref}</h2>
          </div>
          <button onClick={onClose} className="icon-button" aria-label="Close details">
            <X size={17} />
          </button>
        </div>

        <div className="space-y-6 p-6">
          <div className="flex items-center justify-between">
            <StatusPill tone={statusTone(job.status)}>{job.status}</StatusPill>
            {!editing && !isClosed && (
              <button onClick={startEditing} className="text-xs font-semibold text-primary">
                Edit
              </button>
            )}
          </div>

          {warning && (
            <div className="drawer-warning flex gap-2">
              <AlertTriangle size={14} className="mt-0.5 flex-none" />
              <span>
                {warning}.
                {job.conflictType && " Change the technician, date or time to fix it."}
              </span>
            </div>
          )}

          {changedMeanwhile && (
            <div className="drawer-warning flex items-start justify-between gap-3" role="alert">
              <span>Someone else just updated this jobcard. Load the latest before saving your changes.</span>
              <button className="secondary-button flex-none" onClick={startEditing}>
                Load latest
              </button>
            </div>
          )}

          {editing && (
            <div className="rounded-lg border border-border bg-slate-50 p-4">
              <label className="block text-xs font-medium">
                Technician
                <select
                  value={draft.technicianId}
                  onChange={(e) => set("technicianId")(e.target.value)}
                  className="control-input mt-2 w-full"
                >
                  <option value="">Unassigned</option>
                  {techGroups.map(([location, techs]) => (
                    <optgroup key={location} label={location}>
                      {techs.map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.name} · {t.role}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              </label>
              <div className="mt-4 grid grid-cols-3 gap-3">
                <label className="text-xs font-medium">
                  Date
                  <input
                    type="date"
                    value={draft.date}
                    onChange={(e) => set("date")(e.target.value)}
                    className="control-input mt-2 w-full"
                  />
                </label>
                <label className="text-xs font-medium">
                  Start time
                  <input
                    type="time"
                    value={draft.time}
                    onChange={(e) => set("time")(e.target.value)}
                    className="control-input mt-2 w-full"
                  />
                </label>
                <label className="text-xs font-medium">
                  Duration
                  <input
                    type="number"
                    min={1}
                    max={720}
                    step={15}
                    value={draft.duration}
                    onChange={(e) => set("duration")(e.target.value)}
                    className="control-input mt-2 w-full"
                    aria-describedby="duration-help"
                  />
                </label>
              </div>
              <p id="duration-help" className="mt-2 text-[10px] text-muted-foreground">
                Duration is in minutes. The schedule checks for clashes when you save.
              </p>
              {formError && (
                <p className="field-error" role="alert">
                  {formError}
                </p>
              )}
              <div className="mt-4 flex flex-wrap justify-end gap-2">
                {!isPending && (
                  <button className="secondary-button" onClick={() => setEditing(false)} disabled={saving}>
                    Discard
                  </button>
                )}
                {isPending ? (
                  <>
                    <button className="secondary-button" onClick={() => save(false)} disabled={saving || !hasChanges}>
                      Save
                    </button>
                    <button className="primary-button" onClick={() => save(true)} disabled={saving}>
                      {saving ? "Saving…" : "Schedule job"}
                    </button>
                  </>
                ) : (
                  <button className="primary-button" onClick={() => save(false)} disabled={saving || !hasChanges}>
                    {saving ? "Saving…" : "Save"}
                  </button>
                )}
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
            <p className="mt-1 rounded-lg bg-slate-50 p-3 text-xs leading-relaxed">{job.notes || "No notes"}</p>
          </div>

          <div>
            <div className="flex items-center gap-2 text-xs font-semibold">
              <Activity size={14} className="text-primary" />
              Activity history
            </div>
            <div className="mt-3 border-l border-border pl-4">
              <div className="text-[11px] font-medium">Jobcard received</div>
              <div className="mt-1 text-[10px] text-muted-foreground">
                {joinParts(job.source, fmtTimestamp(job.receivedAt)) || "—"}
              </div>
              {job.technician && job.assignedAt && (
                <>
                  <div className="mt-3 text-[11px] font-medium">Assigned to {job.technician}</div>
                  <div className="mt-1 text-[10px] text-muted-foreground">
                    {joinParts(job.assignedBy, fmtTimestamp(job.assignedAt))}
                  </div>
                </>
              )}
            </div>
          </div>

          {!isClosed && (
            <div className="border-t border-border pt-5">
              <div className="mb-3 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">Actions</div>
              {confirmCancel ? (
                <div className="rounded-lg border border-rose-200 bg-rose-50 p-3">
                  <p className="text-xs text-rose-800">
                    Cancel {job.ref}? It comes off the board but stays in the records.
                  </p>
                  <div className="mt-3 flex justify-end gap-2">
                    <button className="secondary-button" onClick={() => setConfirmCancel(false)} disabled={saving}>
                      Keep job
                    </button>
                    <button
                      className="primary-button danger-button"
                      onClick={cancelJob}
                      disabled={saving}
                    >
                      {saving ? "Cancelling…" : "Cancel jobcard"}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  <button onClick={startEditing} className="secondary-button">
                    <Wrench size={14} /> Reassign
                  </button>
                  <button onClick={startEditing} className="secondary-button">
                    <CalendarDays size={14} /> Reschedule
                  </button>
                  <button onClick={() => setConfirmCancel(true)} className="secondary-button danger-text col-span-2">
                    <X size={14} /> Cancel jobcard
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
