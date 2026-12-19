"use client";

import { X } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { ApiError } from "@/lib/api/client";
import type { Technician } from "@/lib/dispatch/types";
import { createLeave } from "../leave.service";
import { LEAVE_TYPES, type LeaveRecord, type LeaveType } from "../leave.types";

type Props = {
  technicians: Technician[];
  today: string; // YYYY-MM-DD, default first day
  onClose: () => void;
  onAdded: (record: LeaveRecord, jobsMovedToReview: number) => void;
};

type Form = {
  technicianId: string;
  type: LeaveType;
  start: string;
  end: string;
  notes: string;
};
type FieldErrors = Partial<Record<keyof Form, string>>;

/** Same rules the server applies (lib/server/queries.ts → validateNewLeave). */
function check(form: Form): FieldErrors {
  const errors: FieldErrors = {};
  if (!form.technicianId) errors.technicianId = "Choose a technician.";
  if (!form.start) errors.start = "Choose the first day.";
  if (!form.end) errors.end = "Choose the last day.";
  else if (form.start && form.end < form.start)
    errors.end = "Must be on or after the first day.";
  if (form.notes.trim().length > 500)
    errors.notes = "Keep it to 500 characters or fewer.";
  else if (form.type === "Other" && !form.notes.trim())
    errors.notes = "Say what kind of leave this is.";
  return errors;
}

/** Slide-in form to record approved leave: technician, leave type, first and last day, and a note. */
export function LeaveFormDrawer({
  technicians,
  today,
  onClose,
  onAdded,
}: Props) {
  const [form, setForm] = useState<Form>({
    technicianId: "",
    type: "Annual leave",
    start: today,
    end: "",
    notes: "",
  });
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const firstRef = useRef<HTMLSelectElement>(null);

  useEffect(() => firstRef.current?.focus(), []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !saving) onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, saving]);

  // Technician picker: names only, A–Z.
  const sortedTechs = useMemo(
    () => [...technicians].sort((a, b) => a.name.localeCompare(b.name)),
    [technicians],
  );

  const set =
    <K extends keyof Form>(field: K) =>
    (value: Form[K]) => {
      setForm((f) => ({ ...f, [field]: value }));
      setErrors((e) => ({ ...e, [field]: undefined }));
      setFormError(null);
    };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const found = check(form);
    setErrors(found);
    if (Object.keys(found).length) return;
    setSaving(true);
    try {
      const { record, jobsMovedToReview } = await createLeave({
        ...form,
        notes: form.notes.trim(),
      });
      onAdded(record, jobsMovedToReview);
    } catch (err) {
      setSaving(false);
      setFormError(
        err instanceof ApiError && (err.status === 400 || err.status === 409)
          ? err.message
          : "Couldn't save the leave. Check the connection and try again.",
      );
    }
  };

  const fieldError = (field: keyof Form) =>
    errors[field] && (
      <p id={`leave-${field}-error`} className="leave-field-error" role="alert">
        {errors[field]}
      </p>
    );

  return (
    <div
      className="fixed inset-0 z-40 flex justify-end bg-slate-950/25"
      onClick={() => !saving && onClose()}
    >
      <aside
        className="leave-drawer h-full w-full max-w-[450px] overflow-y-auto bg-card shadow-2xl"
        onClick={(e) => e.stopPropagation()}
        aria-label="Add leave"
      >
        <div className="flex items-center justify-between border-b border-border px-6 py-5">
          <div>
            <div className="text-[10px] font-semibold uppercase tracking-[.14em] text-muted-foreground">
              Team availability
            </div>
            <h2 className="mt-1 text-lg font-semibold">Add leave</h2>
          </div>
          <button
            onClick={onClose}
            className="icon-button"
            aria-label="Close"
            disabled={saving}
          >
            <X size={17} />
          </button>
        </div>

        <form onSubmit={submit} noValidate className="space-y-5 p-6">
          <label className="block text-xs font-medium">
            Technician
            <select
              ref={firstRef}
              value={form.technicianId}
              onChange={(e) => set("technicianId")(e.target.value)}
              className="control-input mt-2 w-full"
              aria-invalid={!!errors.technicianId}
              aria-describedby={
                errors.technicianId ? "leave-technicianId-error" : undefined
              }
            >
              <option value="">Choose…</option>
              {sortedTechs.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
            {fieldError("technicianId")}
          </label>

          <label className="block text-xs font-medium">
            Leave type
            <select
              value={form.type}
              onChange={(e) => set("type")(e.target.value as LeaveType)}
              className="control-input mt-2 w-full"
            >
              {LEAVE_TYPES.map((type) => (
                <option key={type} value={type}>
                  {type}
                </option>
              ))}
            </select>
          </label>

          <div className="grid grid-cols-2 gap-3">
            <label className="block text-xs font-medium">
              From
              <input
                type="date"
                value={form.start}
                onChange={(e) => set("start")(e.target.value)}
                className="control-input mt-2 w-full"
                aria-invalid={!!errors.start}
                aria-describedby={
                  errors.start ? "leave-start-error" : undefined
                }
              />
              {fieldError("start")}
            </label>
            <label className="block text-xs font-medium">
              Until
              <input
                type="date"
                value={form.end}
                min={form.start || undefined}
                onChange={(e) => set("end")(e.target.value)}
                className="control-input mt-2 w-full"
                aria-invalid={!!errors.end}
                aria-describedby={
                  errors.end ? "leave-end-error" : "leave-end-help"
                }
              />
              {fieldError("end") || (
                <p
                  id="leave-end-help"
                  className="mt-1.5 text-[10px] text-muted-foreground"
                >
                  Last day of leave.
                </p>
              )}
            </label>
          </div>

          <label className="block text-xs font-medium">
            Notes{" "}
            {form.type !== "Other" && (
              <span className="font-normal text-muted-foreground">
                (optional)
              </span>
            )}
            <textarea
              value={form.notes}
              onChange={(e) => set("notes")(e.target.value)}
              className="control-input leave-notes mt-2 w-full"
              maxLength={500}
              aria-invalid={!!errors.notes}
              aria-describedby={
                errors.notes ? "leave-notes-error" : "leave-notes-help"
              }
            />
            {fieldError("notes") || (
              <p
                id="leave-notes-help"
                className="mt-1.5 text-[10px] text-muted-foreground"
              >
                Reason for the leave
                {form.type === "Other" ? " — required for Other." : "."}
              </p>
            )}
          </label>

          <p className="rounded-lg bg-slate-50 px-3 py-2.5 text-[10px] leading-relaxed text-muted-foreground">
            Jobs already booked for this technician on these days move to Needs
            review.
          </p>

          {formError && (
            <div className="leave-form-error" role="alert">
              {formError}
            </div>
          )}

          <div className="flex justify-end gap-2 border-t border-border pt-5">
            <button
              type="button"
              className="secondary-button"
              onClick={onClose}
              disabled={saving}
            >
              Cancel
            </button>
            <button type="submit" className="primary-button" disabled={saving}>
              {saving ? "Saving…" : "Add leave"}
            </button>
          </div>
        </form>
      </aside>
    </div>
  );
}
