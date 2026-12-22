"use client";

import { Trash2, X } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { ApiError } from "@/lib/api/client";
import { createTechnician, deleteTechnician, updateTechnician } from "@/lib/dispatch/technician.service";
import { TECHNICIAN_ROLES, type Technician, type TechnicianRole } from "@/lib/dispatch/types";
import type { Location, TechnicianChangesInput } from "../locations.types";

type Props = {
  /** Leave out to ADD a technician; pass one to EDIT them. */
  technician?: Technician;
  technicians: Technician[]; // to catch a duplicate name before sending (add only)
  locations: Location[];
  today: string; // YYYY-MM-DD, default first day when adding
  onClose: () => void;
  onAdded: (technician: Technician) => void;
  onSaved: (technician: Technician) => void;
  onDeleted: (name: string, jobsMovedToReview: number) => void;
};

type Form = {
  name: string;
  role: TechnicianRole;
  locationId: string; // a location's id, NEW_LOCATION while typing a new one, "" when not chosen
  newLocation: string;
  baseSpot: string;
  assignedFrom: string;
  assignedUntil: string;
};

type FieldErrors = Partial<Record<keyof Form, string>>;

const cleanName = (name: string) => name.trim().replace(/\s+/g, " ");

/** Dropdown value of the "+ New location…" option. */
const NEW_LOCATION = "__new__";

/** The listed location a typed name means (capitals and extra spaces ignored), if any. */
const sameNamed = (typed: string, locations: Location[]) => {
  const name = cleanName(typed).toLowerCase();
  return name ? locations.find((l) => cleanName(l.name).toLowerCase() === name) : undefined;
};

/** What to send for the location: an existing id, or a new name (an existing match is used instead). */
function locationChoice(form: Form, locations: Location[]): { locationId: string | null; newLocation: string | null } {
  if (form.locationId !== NEW_LOCATION) return { locationId: form.locationId || null, newLocation: null };
  const match = sameNamed(form.newLocation, locations);
  return match ? { locationId: match.id, newLocation: null } : { locationId: null, newLocation: cleanName(form.newLocation) };
}

const formOf = (t: Technician): Form => ({
  name: t.name,
  role: t.role,
  locationId: t.locationId ?? "",
  newLocation: "",
  baseSpot: t.baseSpot,
  assignedFrom: t.assignedFrom,
  assignedUntil: t.assignedUntil ?? "",
});

/** Same rules the server applies (lib/server/queries.ts). The name is only checked when adding. */
function check(form: Form, technicians: Technician[], adding: boolean): FieldErrors {
  const errors: FieldErrors = {};
  if (adding) {
    const name = cleanName(form.name);
    if (name.length < 2 || name.length > 80) errors.name = "Enter the full name (2–80 characters).";
    else if (!/^[\p{L}][\p{L}\p{M} .'-]*$/u.test(name))
      errors.name = "Use letters, spaces, apostrophes and hyphens only.";
    else if (technicians.some((t) => t.name.toLowerCase() === name.toLowerCase()))
      errors.name = `${name} is already on the team.`;
  }
  if (!form.locationId) errors.locationId = "Choose a location.";
  if (form.locationId === NEW_LOCATION) {
    const place = cleanName(form.newLocation);
    if (place.length < 2 || place.length > 60) errors.newLocation = "Enter the location (2–60 characters).";
    else if (!/^[\p{L}\p{N}][\p{L}\p{M}\p{N} .,'&()\/-]*$/u.test(place))
      errors.newLocation = "Use letters, numbers, spaces and - / & ' . , ( ) only.";
  }
  if (form.baseSpot.trim().length > 80) errors.baseSpot = "Keep it to 80 characters or fewer.";
  if (!form.assignedFrom) errors.assignedFrom = "Choose the first day.";
  if (form.assignedUntil && form.assignedFrom && form.assignedUntil < form.assignedFrom)
    errors.assignedUntil = "Must be on or after the first day.";
  return errors;
}

/** Only the fields that differ from the technician as they were when the form opened. */
function changesFrom(original: Technician, form: Form, locations: Location[]): TechnicianChangesInput {
  const changes: TechnicianChangesInput = {};
  if (form.role !== original.role) changes.role = form.role;
  const place = locationChoice(form, locations);
  if (place.newLocation) changes.newLocation = place.newLocation;
  else if (place.locationId && place.locationId !== original.locationId) changes.locationId = place.locationId;
  if (form.baseSpot.trim() !== original.baseSpot) changes.baseSpot = form.baseSpot.trim();
  if (form.assignedFrom !== original.assignedFrom) changes.assignedFrom = form.assignedFrom;
  if ((form.assignedUntil || null) !== original.assignedUntil) changes.assignedUntil = form.assignedUntil || null;
  return changes;
}

/**
 * Slide-in form for one technician.
 *   Add:  full name, role, location, optional spot, and how long they stay (From / optional Until).
 *   Edit: the same, except the name (shown, locked) — plus "Delete technician" (permanent, asks first).
 */
export function TechnicianFormDrawer({
  technician,
  technicians,
  locations,
  today,
  onClose,
  onAdded,
  onSaved,
  onDeleted,
}: Props) {
  const adding = !technician;
  const [original] = useState(technician); // the technician as they were when the form opened
  const [form, setForm] = useState<Form>(() =>
    technician
      ? formOf(technician)
      : { name: "", role: "Technician", locationId: "", newLocation: "", baseSpot: "", assignedFrom: today, assignedUntil: "" },
  );
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const firstFieldRef = useRef<HTMLInputElement & HTMLSelectElement>(null);
  const newLocationRef = useRef<HTMLInputElement>(null);
  const locationSelectRef = useRef<HTMLSelectElement>(null);
  const typingLocation = form.locationId === NEW_LOCATION;
  const typedMatch = typingLocation ? sameNamed(form.newLocation, locations) : undefined;

  const changes = original ? changesFrom(original, form, locations) : {};
  const hasChanges = Object.keys(changes).length > 0;

  useEffect(() => firstFieldRef.current?.focus(), []);

  const chooseLocation = (value: string) => {
    set("locationId")(value);
    setErrors((e) => ({ ...e, newLocation: undefined }));
    if (value === NEW_LOCATION) requestAnimationFrame(() => newLocationRef.current?.focus());
  };

  const backToList = () => {
    setForm((f) => ({ ...f, locationId: original?.locationId ?? "", newLocation: "" }));
    setErrors((e) => ({ ...e, locationId: undefined, newLocation: undefined }));
    requestAnimationFrame(() => locationSelectRef.current?.focus());
  };

  // Escape backs out of the delete question first, then closes (never while saving).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || saving) return;
      if (confirmDelete) setConfirmDelete(false);
      else onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, saving, confirmDelete]);

  const set = <K extends keyof Form>(field: K) => (value: Form[K]) => {
    setForm((f) => ({ ...f, [field]: value }));
    setErrors((e) => ({ ...e, [field]: undefined }));
    setFormError(null);
  };

  const explain = (err: unknown, fallback: string) =>
    err instanceof ApiError && [400, 404, 409].includes(err.status) ? err.message : fallback;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const found = check(form, technicians, adding);
    setErrors(found);
    if (Object.keys(found).length) return;

    setSaving(true);
    try {
      if (adding) {
        onAdded(
          await createTechnician({
            name: cleanName(form.name),
            role: form.role,
            ...locationChoice(form, locations),
            baseSpot: form.baseSpot.trim(),
            assignedFrom: form.assignedFrom,
            assignedUntil: form.assignedUntil || null,
          }),
        );
      } else if (original) {
        onSaved(await updateTechnician(original.id, changes));
      }
    } catch (err) {
      setSaving(false);
      setFormError(
        explain(err, adding ? "Couldn't add the technician. Check the connection and try again." : "Couldn't save the changes. Check the connection and try again."),
      );
    }
  };

  const remove = async () => {
    if (!original) return;
    setSaving(true);
    try {
      const { jobsMovedToReview } = await deleteTechnician(original.id);
      onDeleted(original.name, jobsMovedToReview);
    } catch (err) {
      setSaving(false);
      setConfirmDelete(false);
      setFormError(explain(err, "Couldn't delete the technician. Check the connection and try again."));
    }
  };

  const fieldError = (field: keyof Form) =>
    errors[field] && (
      <p id={`${field}-error`} className="tech-field-error" role="alert">
        {errors[field]}
      </p>
    );

  const title = adding ? "Add technician" : "Edit technician";

  return (
    <div className="fixed inset-0 z-40 flex justify-end bg-slate-950/25" onClick={() => !saving && onClose()}>
      <aside
        className="tech-drawer h-full w-full max-w-[450px] overflow-y-auto bg-card shadow-2xl"
        onClick={(e) => e.stopPropagation()}
        aria-label={title}
      >
        <div className="flex items-center justify-between border-b border-border px-6 py-5">
          <div>
            <div className="text-[10px] font-semibold uppercase tracking-[.14em] text-muted-foreground">Team</div>
            <h2 className="mt-1 text-lg font-semibold">{title}</h2>
          </div>
          <button onClick={onClose} className="icon-button" aria-label="Close" disabled={saving}>
            <X size={17} />
          </button>
        </div>

        <form onSubmit={submit} noValidate className="space-y-5 p-6">
          {adding ? (
            <label className="block text-xs font-medium">
              Full name
              <input
                ref={firstFieldRef}
                value={form.name}
                onChange={(e) => set("name")(e.target.value)}
                className="control-input mt-2 w-full"
                autoComplete="off"
                aria-invalid={!!errors.name}
                aria-describedby={errors.name ? "name-error" : "name-help"}
              />
              {fieldError("name") || (
                <p id="name-help" className="mt-1.5 text-[10px] text-muted-foreground">
                  As it should appear on jobcards. It can't be changed later.
                </p>
              )}
            </label>
          ) : (
            <div>
              <div className="text-xs font-medium">Full name</div>
              <div className="mt-2 rounded-lg bg-slate-50 px-3 py-2.5 text-sm font-semibold">{form.name}</div>
              <p className="mt-1.5 text-[10px] text-muted-foreground">Names can't be changed.</p>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <label className="block text-xs font-medium">
              Role
              <select
                ref={adding ? undefined : firstFieldRef}
                value={form.role}
                onChange={(e) => set("role")(e.target.value as TechnicianRole)}
                className="control-input mt-2 w-full"
              >
                {TECHNICIAN_ROLES.map((role) => (
                  <option key={role} value={role}>
                    {role}
                  </option>
                ))}
              </select>
            </label>
            {typingLocation ? (
              <div className="block text-xs font-medium">
                <label htmlFor="new-location">New location</label>
                <input
                  id="new-location"
                  ref={newLocationRef}
                  value={form.newLocation}
                  onChange={(e) => set("newLocation")(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Escape") {
                      e.stopPropagation();
                      e.nativeEvent.stopImmediatePropagation();
                      backToList();
                    }
                  }}
                  className="control-input mt-2 w-full"
                  autoComplete="off"
                  maxLength={60}
                  aria-invalid={!!errors.newLocation}
                  aria-describedby={errors.newLocation ? "newLocation-error" : "new-location-help"}
                />
                {fieldError("newLocation") || (
                  <p id="new-location-help" className="mt-1.5 text-[10px] text-muted-foreground">
                    {typedMatch ? `Already in the list. ${typedMatch.name} will be used.` : "Added to the list when you save."}
                  </p>
                )}
                <button type="button" className="tech-link-button mt-1" onClick={backToList}>
                  Choose from list
                </button>
              </div>
            ) : (
              <label className="block text-xs font-medium">
                Location
                <select
                  ref={locationSelectRef}
                  value={form.locationId}
                  onChange={(e) => chooseLocation(e.target.value)}
                  className="control-input mt-2 w-full"
                  aria-invalid={!!errors.locationId}
                  aria-describedby={errors.locationId ? "locationId-error" : undefined}
                >
                  <option value="">Choose…</option>
                  <option value={NEW_LOCATION}>+ New location…</option>
                  <optgroup label="Locations">
                    {locations.map((l) => (
                      <option key={l.id} value={l.id}>
                        {l.name}
                      </option>
                    ))}
                  </optgroup>
                </select>
                {fieldError("locationId")}
              </label>
            )}
          </div>

          <label className="block text-xs font-medium">
            Spot <span className="font-normal text-muted-foreground">(optional)</span>
            <input
              value={form.baseSpot}
              onChange={(e) => set("baseSpot")(e.target.value)}
              className="control-input mt-2 w-full"
              autoComplete="off"
              aria-describedby={errors.baseSpot ? "baseSpot-error" : "spot-help"}
            />
            {fieldError("baseSpot") || (
              <p id="spot-help" className="mt-1.5 text-[10px] text-muted-foreground">
                Exact place within the location, e.g. Quickmart.
              </p>
            )}
          </label>

          <div className="grid grid-cols-2 gap-3">
            <label className="block text-xs font-medium">
              From
              <input
                type="date"
                value={form.assignedFrom}
                onChange={(e) => set("assignedFrom")(e.target.value)}
                className="control-input mt-2 w-full"
                aria-invalid={!!errors.assignedFrom}
                aria-describedby={errors.assignedFrom ? "assignedFrom-error" : undefined}
              />
              {fieldError("assignedFrom")}
            </label>
            <label className="block text-xs font-medium">
              Until <span className="font-normal text-muted-foreground">(optional)</span>
              <input
                type="date"
                value={form.assignedUntil}
                min={form.assignedFrom || undefined}
                onChange={(e) => set("assignedUntil")(e.target.value)}
                className="control-input mt-2 w-full"
                aria-invalid={!!errors.assignedUntil}
                aria-describedby={errors.assignedUntil ? "assignedUntil-error" : "until-help"}
              />
              {fieldError("assignedUntil") || (
                <p id="until-help" className="mt-1.5 text-[10px] text-muted-foreground">
                  Leave empty if there's no end date.
                </p>
              )}
            </label>
          </div>

          {formError && (
            <div className="tech-form-error" role="alert">
              {formError}
            </div>
          )}

          <div className="flex justify-end gap-2 border-t border-border pt-5">
            <button type="button" className="secondary-button" onClick={onClose} disabled={saving}>
              Cancel
            </button>
            <button type="submit" className="primary-button" disabled={saving || (!adding && !hasChanges)}>
              {saving && !confirmDelete ? (adding ? "Adding…" : "Saving…") : adding ? "Add technician" : "Save changes"}
            </button>
          </div>
        </form>

        {!adding && original && (
          <div className="mx-6 mb-6 border-t border-border pt-5">
            {confirmDelete ? (
              <div className="rounded-lg border border-rose-200 bg-rose-50 p-4" role="alertdialog" aria-label="Confirm delete">
                <p className="text-xs font-semibold text-rose-900">Delete {original.name} permanently?</p>
                <p className="mt-1.5 text-[11px] leading-relaxed text-rose-800">
                  This can't be undone. Their past jobcards will show "Unassigned", their leave records are deleted,
                  and their unfinished jobs move to Needs review.
                </p>
                <div className="mt-3 flex justify-end gap-2">
                  <button className="secondary-button" onClick={() => setConfirmDelete(false)} disabled={saving}>
                    Keep technician
                  </button>
                  <button className="primary-button tech-danger-button" onClick={remove} disabled={saving}>
                    {saving ? "Deleting…" : "Delete technician"}
                  </button>
                </div>
              </div>
            ) : (
              <button
                className="secondary-button tech-danger-text w-full"
                onClick={() => setConfirmDelete(true)}
                disabled={saving}
              >
                <Trash2 size={14} /> Delete technician
              </button>
            )}
          </div>
        )}
      </aside>
    </div>
  );
}
