/**
 * SERVER ONLY — every database read and write the app makes, in one place.
 * This is the only file that knows table and column names; it returns the exact
 * shapes in lib/dispatch/types.ts and the page types in /features.
 */
import type { Location } from "@/features/technician-locations/locations.types";
import { LEAVE_TYPES, type LeaveRecord, type LeaveType } from "@/features/technicians-on-leave/leave.types";
import { JOB_STATUSES, TECHNICIAN_ROLES, type Job, type JobChanges, type TechnicianRole } from "@/lib/dispatch/types";
import type { PoolClient } from "pg";
import { db } from "./db";
import { isISODate, isTime, isUuid, nairobiToday } from "./http";

/** Server-side technician row (the browser adds initials and colour). */
export type TechnicianRow = {
  id: string;
  name: string;
  role: string;
  locationId: string | null;
  location: string;
  baseSpot: string;
  assignedFrom: string; // YYYY-MM-DD
  assignedUntil: string | null; // YYYY-MM-DD, null = no end date
};

// ---------------------------------------------------------------------------
// Jobcards
// ---------------------------------------------------------------------------

const JOB_SELECT = `
  select j.id,
         j.jc_ref                              as ref,
         j.service_type                        as service,
         j.technician_id                       as "technicianId",
         coalesce(t.full_name, '')             as technician,
         coalesce(j.location_id, t.location_id) as "locationId",
         coalesce(jl.name, tl.name, '')        as location,
         to_char(j.scheduled_date, 'YYYY-MM-DD') as date,
         to_char(j.start_time, 'HH24:MI')      as time,
         j.duration_min                        as duration,
         j.status,
         j.notes,
         j.source,
         j.received_at                         as "receivedAt",
         j.assigned_by                         as "assignedBy",
         j.assigned_at                         as "assignedAt",
         j.conflict_type                       as "conflictType",
         c.jc_ref                              as "conflictJobRef",
         j.version
  from public.jobcards j
  left join public.technicians t  on t.id  = j.technician_id
  left join public.locations   jl on jl.id = j.location_id
  left join public.locations   tl on tl.id = t.location_id
  left join public.jobcards    c  on c.id  = j.conflict_jobcard_id`;

/** Postgres returns timestamps as Date objects; send them as ISO text. */
function toJob(row: Record<string, unknown>): Job {
  const iso = (v: unknown) => (v instanceof Date ? v.toISOString() : (v as string | undefined) ?? undefined);
  return {
    ...(row as unknown as Job),
    receivedAt: iso(row.receivedAt),
    assignedAt: iso(row.assignedAt),
    assignedBy: (row.assignedBy as string | null) ?? undefined,
  };
}

/**
 * Jobs scheduled between `from` and `to` (inclusive).
 * With includeUndated, also every Pending jobcard that has no date yet (they always need attention).
 */
export async function listJobs(from: string, to: string, includeUndated: boolean): Promise<Job[]> {
  const { rows } = await db().query(
    `${JOB_SELECT}
     where (j.scheduled_date between $1 and $2)
        or ($3 and j.scheduled_date is null and j.status = 'Pending')
     order by j.scheduled_date nulls first, j.start_time nulls first, j.jc_ref`,
    [from, to, includeUndated],
  );
  return rows.map(toJob);
}

export async function getJob(id: string): Promise<Job | null> {
  const { rows } = await db().query(`${JOB_SELECT} where j.id = $1`, [id]);
  return rows[0] ? toJob(rows[0]) : null;
}

export type UpdateResult =
  | { ok: true; job: Job }
  | { ok: false; reason: "invalid"; message: string }
  | { ok: false; reason: "not-found" }
  | { ok: false; reason: "stale"; job: Job };

/** Checks every field the browser sent; returns an error message or null. */
export function validateChanges(changes: unknown): string | null {
  if (!changes || typeof changes !== "object" || Array.isArray(changes)) return "changes must be an object";
  const c = changes as Record<string, unknown>;
  const allowed = new Set(["technicianId", "date", "time", "duration", "status", "notes"]);
  for (const key of Object.keys(c)) if (!allowed.has(key)) return `${key} cannot be changed`;
  if (Object.keys(c).length === 0) return "nothing to change";
  if ("technicianId" in c && c.technicianId !== null && !isUuid(c.technicianId)) return "technician is not valid";
  if ("date" in c && c.date !== null && !isISODate(c.date)) return "date must be YYYY-MM-DD";
  if ("time" in c && c.time !== null && !isTime(c.time)) return "time must be HH:mm";
  if ("duration" in c && !(Number.isInteger(c.duration) && (c.duration as number) >= 1 && (c.duration as number) <= 720))
    return "duration must be 1–720 minutes";
  if ("status" in c && !JOB_STATUSES.includes(c.status as Job["status"])) return "status is not valid";
  if ("notes" in c && !(typeof c.notes === "string" && c.notes.length <= 2000)) return "notes must be text (max 2000)";
  return null;
}

const COLUMN: Record<keyof JobChanges, string> = {
  technicianId: "technician_id",
  date: "scheduled_date",
  time: "start_time",
  duration: "duration_min",
  status: "status",
  notes: "notes",
};

/**
 * Saves changes only if the jobcard is still at `version` — so an edit based on an
 * old copy (someone else saved in between) is refused instead of overwriting theirs.
 * The database then re-checks double-booking and leave for the new values.
 */
export async function updateJob(id: string, version: number, changes: JobChanges): Promise<UpdateResult> {
  const sets: string[] = [];
  const values: unknown[] = [id, version];
  for (const [key, value] of Object.entries(changes) as [keyof JobChanges, unknown][]) {
    values.push(value);
    sets.push(`${COLUMN[key]} = $${values.length}`);
  }
  if (changes.technicianId) sets.push("assigned_at = now()");

  try {
    const { rowCount } = await db().query(
      `update public.jobcards set ${sets.join(", ")} where id = $1 and version = $2`,
      values,
    );
    if (rowCount === 1) {
      const job = await getJob(id);
      if (job) return { ok: true, job };
    }
  } catch (e) {
    const code = (e as { code?: string }).code;
    const constraint = (e as { constraint?: string }).constraint;
    if (code === "23514" && constraint === "scheduled_jobs_are_complete")
      return { ok: false, reason: "invalid", message: "A scheduled job needs a technician, a date and a start time." };
    if (code === "23503") return { ok: false, reason: "invalid", message: "That technician no longer exists." };
    if (code === "23514") return { ok: false, reason: "invalid", message: "One of the values is not allowed." };
    throw e;
  }

  const current = await getJob(id);
  return current ? { ok: false, reason: "stale", job: current } : { ok: false, reason: "not-found" };
}

// ---------------------------------------------------------------------------
// Technicians
// ---------------------------------------------------------------------------

const TECHNICIAN_SELECT = `
  select t.id,
         t.full_name                             as name,
         t.role,
         t.location_id                           as "locationId",
         coalesce(l.name, '')                    as location,
         t.base_spot                             as "baseSpot",
         to_char(t.assigned_from, 'YYYY-MM-DD')  as "assignedFrom",
         to_char(t.assigned_until, 'YYYY-MM-DD') as "assignedUntil"
  from public.technicians t
  left join public.locations l on l.id = t.location_id`;

export async function listTechnicians(): Promise<TechnicianRow[]> {
  const { rows } = await db().query(`${TECHNICIAN_SELECT} where t.is_active order by l.name nulls last, t.full_name`);
  return rows;
}

export type NewTechnician = {
  name: string;
  role: TechnicianRole;
  /** An existing location's id, or null when `newLocation` is given. */
  locationId: string | null;
  /** A location typed in the form; added to the list on save (or the existing one with that name is used). */
  newLocation: string | null;
  baseSpot: string;
  assignedFrom: string;
  assignedUntil: string | null;
};

/**
 * Checks a new technician from the form. Returns the cleaned-up values, or a plain-language
 * message naming the first problem. The browser checks the same things; this is the real guard.
 */
export function validateNewTechnician(input: unknown): { ok: true; value: NewTechnician } | { ok: false; message: string } {
  if (!input || typeof input !== "object" || Array.isArray(input)) return { ok: false, message: "Send the technician's details." };
  const i = input as Record<string, unknown>;
  const name = typeof i.name === "string" ? i.name.trim().replace(/\s+/g, " ") : "";
  if (name.length < 2 || name.length > 80) return { ok: false, message: "Full name must be 2–80 characters." };
  if (!/^[\p{L}][\p{L}\p{M} .'-]*$/u.test(name)) return { ok: false, message: "Full name can only contain letters, spaces, apostrophes and hyphens." };
  if (!TECHNICIAN_ROLES.includes(i.role as TechnicianRole)) return { ok: false, message: "Choose a role." };
  const place = checkLocationChoice(i);
  if (!place.ok) return place;
  const baseSpot = typeof i.baseSpot === "string" ? i.baseSpot.trim() : "";
  if (baseSpot.length > 80) return { ok: false, message: "Spot must be 80 characters or fewer." };
  if (!isISODate(i.assignedFrom)) return { ok: false, message: "Choose the first day at the location." };
  const until = i.assignedUntil === null || i.assignedUntil === undefined || i.assignedUntil === "" ? null : i.assignedUntil;
  if (until !== null && !isISODate(until)) return { ok: false, message: "The last day must be a date." };
  if (until !== null && (until as string) < (i.assignedFrom as string)) return { ok: false, message: "The last day can't be before the first day." };
  return {
    ok: true,
    value: { name, role: i.role as TechnicianRole, ...place.value, baseSpot, assignedFrom: i.assignedFrom, assignedUntil: until as string | null },
  };
}

export type CreateResult = { ok: true; technician: TechnicianRow } | { ok: false; message: string };

/** Adds a technician. Refuses a name already used by an active technician (case and extra spaces ignored). */
export async function createTechnician(t: NewTechnician): Promise<CreateResult> {
  const client = await db().connect();
  try {
    await client.query("begin");
    // Two people adding the same name at the same moment take turns here.
    await client.query("select pg_advisory_xact_lock(hashtext('technician-name:' || lower($1)))", [t.name]);
    const taken = await client.query(
      "select 1 from public.technicians where is_active and lower(full_name) = lower($1)",
      [t.name],
    );
    if (taken.rowCount) {
      await client.query("rollback");
      return { ok: false, message: `${t.name} is already on the team.` };
    }
    const locationId = await resolveLocation(client, t);
    if (!locationId) {
      await client.query("rollback");
      return { ok: false, message: "That location no longer exists." };
    }
    const inserted = await client.query(
      `insert into public.technicians (full_name, role, location_id, base_spot, assigned_from, assigned_until)
       values ($1, $2, $3, $4, $5, $6) returning id`,
      [t.name, t.role, locationId, t.baseSpot, t.assignedFrom, t.assignedUntil],
    );
    await client.query("commit");
    const { rows } = await db().query(`${TECHNICIAN_SELECT} where t.id = $1`, [inserted.rows[0].id]);
    return { ok: true, technician: rows[0] };
  } catch (e) {
    await client.query("rollback").catch(() => {});
    throw e;
  } finally {
    client.release();
  }
}

export type TechnicianChanges = Partial<
  Pick<NewTechnician, "role" | "locationId" | "newLocation" | "baseSpot" | "assignedFrom" | "assignedUntil">
>;

/** Checks an edit from the form. The name can never be changed. */
export function validateTechnicianChanges(
  input: unknown,
): { ok: true; value: TechnicianChanges } | { ok: false; message: string } {
  if (!input || typeof input !== "object" || Array.isArray(input)) return { ok: false, message: "Send the changes." };
  const i = input as Record<string, unknown>;
  if ("name" in i) return { ok: false, message: "A technician's name can't be changed." };
  const allowed = new Set(["role", "locationId", "newLocation", "baseSpot", "assignedFrom", "assignedUntil"]);
  for (const key of Object.keys(i)) if (!allowed.has(key)) return { ok: false, message: `${key} can't be changed here.` };
  if (Object.keys(i).length === 0) return { ok: false, message: "Nothing to change." };

  const value: TechnicianChanges = {};
  if ("role" in i) {
    if (!TECHNICIAN_ROLES.includes(i.role as TechnicianRole)) return { ok: false, message: "Choose a role." };
    value.role = i.role as TechnicianRole;
  }
  if ("locationId" in i || "newLocation" in i) {
    const place = checkLocationChoice(i);
    if (!place.ok) return place;
    Object.assign(value, place.value);
  }
  if ("baseSpot" in i) {
    const spot = typeof i.baseSpot === "string" ? i.baseSpot.trim() : "";
    if (spot.length > 80) return { ok: false, message: "Spot must be 80 characters or fewer." };
    value.baseSpot = spot;
  }
  if ("assignedFrom" in i) {
    if (!isISODate(i.assignedFrom)) return { ok: false, message: "Choose the first day at the location." };
    value.assignedFrom = i.assignedFrom;
  }
  if ("assignedUntil" in i) {
    const until = i.assignedUntil === null || i.assignedUntil === "" ? null : i.assignedUntil;
    if (until !== null && !isISODate(until)) return { ok: false, message: "The last day must be a date." };
    value.assignedUntil = until as string | null;
  }
  return { ok: true, value };
}

const TECH_COLUMN: Record<Exclude<keyof TechnicianChanges, "newLocation">, string> = {
  role: "role",
  locationId: "location_id",
  baseSpot: "base_spot",
  assignedFrom: "assigned_from",
  assignedUntil: "assigned_until",
};

export type TechnicianUpdateResult =
  | { ok: true; technician: TechnicianRow }
  | { ok: false; status: 400 | 404; message: string };

/** Saves an edit to an active technician. The database refuses an Until before the From. */
export async function updateTechnician(id: string, changes: TechnicianChanges): Promise<TechnicianUpdateResult> {
  const client = await db().connect();
  try {
    await client.query("begin");
    const { newLocation, locationId, ...rest } = changes;
    const columns: Partial<Record<keyof TechnicianChanges, unknown>> = { ...rest };
    if (newLocation || locationId) {
      const resolved = await resolveLocation(client, { locationId: locationId ?? null, newLocation: newLocation ?? null });
      if (!resolved) {
        await client.query("rollback");
        return { ok: false, status: 400, message: "That location no longer exists." };
      }
      columns.locationId = resolved;
    }
    const sets: string[] = [];
    const values: unknown[] = [id];
    for (const [key, value] of Object.entries(columns) as [keyof typeof TECH_COLUMN, unknown][]) {
      values.push(value);
      sets.push(`${TECH_COLUMN[key]} = $${values.length}`);
    }
    const { rowCount } = await client.query(
      `update public.technicians set ${sets.join(", ")} where id = $1 and is_active`,
      values,
    );
    if (!rowCount) {
      await client.query("rollback");
      return { ok: false, status: 404, message: "That technician has been deleted." };
    }
    await client.query("commit");
  } catch (e) {
    await client.query("rollback").catch(() => {});
    if ((e as { constraint?: string }).constraint === "technicians_assignment_dates_in_order")
      return { ok: false, status: 400, message: "The last day can't be before the first day." };
    throw e;
  } finally {
    client.release();
  }
  const { rows } = await db().query(`${TECHNICIAN_SELECT} where t.id = $1`, [id]);
  return { ok: true, technician: rows[0] };
}

export type DeleteResult = { ok: true; jobsMovedToReview: number } | { ok: false };

/**
 * PERMANENTLY deletes a technician (it can't be undone). In one step, all or nothing:
 *   1. their unfinished jobs (Scheduled, In progress, Pending — any date) are unassigned and set to
 *      Pending, so they show up in "Needs review" instead of disappearing;
 *   2. the technician row is deleted. The database then empties the technician on their
 *      completed/cancelled jobcards (they show "Unassigned") and deletes their leave records.
 * Returns how many of the moved jobs are from today onwards (or have no date yet).
 */
export async function deleteTechnician(id: string): Promise<DeleteResult> {
  const client = await db().connect();
  try {
    await client.query("begin");
    const exists = await client.query("select 1 from public.technicians where id = $1 for update", [id]);
    if (!exists.rowCount) {
      await client.query("rollback");
      return { ok: false };
    }
    const moved = await client.query(
      `update public.jobcards
          set technician_id = null, status = 'Pending'
        where technician_id = $1
          and status in ('Scheduled', 'In progress', 'Pending')
        returning (scheduled_date is null or scheduled_date >= $2::date) as upcoming`,
      [id, nairobiToday()],
    );
    await client.query("delete from public.technicians where id = $1", [id]);
    await client.query("commit");
    return { ok: true, jobsMovedToReview: moved.rows.filter((r) => r.upcoming).length };
  } catch (e) {
    await client.query("rollback").catch(() => {});
    throw e;
  } finally {
    client.release();
  }
}

// ---------------------------------------------------------------------------
// Leave
// ---------------------------------------------------------------------------

/** How many technicians are on APPROVED leave on `date`. */
export async function countTechniciansOnLeave(date: string): Promise<number> {
  const { rows } = await db().query(
    `select count(distinct l.technician_id)::int as count
     from public.technician_leave l
     join public.technicians t on t.id = l.technician_id and t.is_active
     where l.status = 'Approved' and $1::date between l.start_date and l.end_date`,
    [date],
  );
  return rows[0].count;
}

const LEAVE_SELECT = `
  select l.id,
         l.technician_id                      as "technicianId",
         t.full_name                          as technician,
         t.role,
         coalesce(loc.name, '')               as location,
         l.leave_type                         as type,
         to_char(l.start_date, 'YYYY-MM-DD')  as start,
         to_char(l.end_date, 'YYYY-MM-DD')    as "end",
         l.status,
         l.notes
  from public.technician_leave l
  join public.technicians t on t.id = l.technician_id and t.is_active
  left join public.locations loc on loc.id = t.location_id`;

/**
 * Leave records for the leave page: current, upcoming, and ended in the last 60 days.
 * With `from`/`to`: only APPROVED leave that overlaps those dates (the schedule grid's red rows).
 */
export async function listLeave(range?: { from: string; to: string }): Promise<LeaveRecord[]> {
  if (range) {
    const { rows } = await db().query(
      `${LEAVE_SELECT}
       where l.status = 'Approved' and l.start_date <= $2::date and l.end_date >= $1::date
       order by l.start_date`,
      [range.from, range.to],
    );
    return rows;
  }
  const { rows } = await db().query(
    `${LEAVE_SELECT}
     where l.end_date >= $1::date - 60
     order by l.start_date desc, t.full_name`,
    [nairobiToday()],
  );
  return rows;
}

export type NewLeave = {
  technicianId: string;
  type: LeaveType;
  start: string;
  end: string;
  notes: string;
};

/** Checks a leave record from the form. The browser checks the same things; this is the real guard. */
export function validateNewLeave(input: unknown): { ok: true; value: NewLeave } | { ok: false; message: string } {
  if (!input || typeof input !== "object" || Array.isArray(input)) return { ok: false, message: "Send the leave details." };
  const i = input as Record<string, unknown>;
  if (!isUuid(i.technicianId)) return { ok: false, message: "Choose a technician." };
  if (!LEAVE_TYPES.includes(i.type as LeaveType)) return { ok: false, message: "Choose a leave type." };
  if (!isISODate(i.start)) return { ok: false, message: "Choose the first day of leave." };
  if (!isISODate(i.end)) return { ok: false, message: "Choose the last day of leave." };
  if ((i.end as string) < (i.start as string)) return { ok: false, message: "The last day can't be before the first day." };
  const notes = typeof i.notes === "string" ? i.notes.trim() : "";
  if (notes.length > 500) return { ok: false, message: "Notes must be 500 characters or fewer." };
  if (i.type === "Other" && !notes) return { ok: false, message: "Add a note saying what kind of leave this is." };
  return { ok: true, value: { technicianId: i.technicianId, type: i.type as LeaveType, start: i.start, end: i.end, notes } };
}

export type CreateLeaveResult =
  | { ok: true; record: LeaveRecord; jobsMovedToReview: number }
  | { ok: false; status: 400 | 409; message: string };

/**
 * Records approved leave. In one step, all or nothing:
 *   • refuses leave that overlaps leave the technician already has (names the existing dates);
 *   • saves it as Approved — that is what makes the tech unavailable on those days;
 *   • moves their Scheduled jobs inside the leave dates to Pending, so they appear in
 *     "Needs review" with the reason "… is on leave that day" (the database sets the reason).
 */
export async function createLeave(leave: NewLeave): Promise<CreateLeaveResult> {
  const client = await db().connect();
  try {
    await client.query("begin");
    // Two leave records for the same tech saved at the same moment take turns here.
    await client.query("select pg_advisory_xact_lock(hashtext('leave:' || $1))", [leave.technicianId]);
    const tech = await client.query("select full_name from public.technicians where id = $1 and is_active", [
      leave.technicianId,
    ]);
    if (!tech.rowCount) {
      await client.query("rollback");
      return { ok: false, status: 400, message: "That technician no longer exists." };
    }
    const overlap = await client.query(
      `select to_char(start_date, 'Mon FMDD') as s, to_char(end_date, 'Mon FMDD, YYYY') as e
         from public.technician_leave
        where technician_id = $1 and status in ('Approved', 'Pending')
          and start_date <= $3::date and end_date >= $2::date
        order by start_date limit 1`,
      [leave.technicianId, leave.start, leave.end],
    );
    if (overlap.rowCount) {
      await client.query("rollback");
      const { s, e } = overlap.rows[0];
      return { ok: false, status: 409, message: `${tech.rows[0].full_name} already has leave from ${s} to ${e}.` };
    }
    const inserted = await client.query(
      `insert into public.technician_leave (technician_id, leave_type, start_date, end_date, status, notes)
       values ($1, $2, $3, $4, 'Approved', $5) returning id`,
      [leave.technicianId, leave.type, leave.start, leave.end, leave.notes],
    );
    const moved = await client.query(
      `update public.jobcards set status = 'Pending'
        where technician_id = $1 and status = 'Scheduled'
          and scheduled_date between $2::date and $3::date`,
      [leave.technicianId, leave.start, leave.end],
    );
    await client.query("commit");
    const { rows } = await db().query(`${LEAVE_SELECT} where l.id = $1`, [inserted.rows[0].id]);
    return { ok: true, record: rows[0], jobsMovedToReview: moved.rowCount ?? 0 };
  } catch (e) {
    await client.query("rollback").catch(() => {});
    throw e;
  } finally {
    client.release();
  }
}

// ---------------------------------------------------------------------------
// Locations
// ---------------------------------------------------------------------------

/** Tidies a typed location name: trims and collapses spaces. Letters, digits and - / & ' . , ( ) only. */
export function cleanLocationName(input: unknown): { ok: true; value: string } | { ok: false; message: string } {
  const name = typeof input === "string" ? input.trim().replace(/\s+/g, " ") : "";
  if (name.length < 2 || name.length > 60) return { ok: false, message: "New location must be 2–60 characters." };
  if (!/^[\p{L}\p{N}][\p{L}\p{M}\p{N} .,'&()\/-]*$/u.test(name))
    return { ok: false, message: "New location can only contain letters, numbers, spaces and - / & ' . , ( )" };
  return { ok: true, value: name };
}

/** The form sends either an existing location's id or a typed new name — exactly one. */
function checkLocationChoice(
  i: Record<string, unknown>,
): { ok: true; value: { locationId: string | null; newLocation: string | null } } | { ok: false; message: string } {
  const typed = i.newLocation !== undefined && i.newLocation !== null && i.newLocation !== "";
  if (typed) {
    if (i.locationId) return { ok: false, message: "Choose a location or type a new one, not both." };
    const name = cleanLocationName(i.newLocation);
    return name.ok ? { ok: true, value: { locationId: null, newLocation: name.value } } : name;
  }
  if (!isUuid(i.locationId)) return { ok: false, message: "Choose a location." };
  return { ok: true, value: { locationId: i.locationId, newLocation: null } };
}

/**
 * The location id to save on a technician, inside the caller's transaction.
 *   existing id → that id if the location is still active, otherwise null
 *   typed name  → the location already called that (capitals/spaces ignored; brought back if it was
 *                 switched off), or a new one added to the list
 */
async function resolveLocation(
  client: PoolClient,
  choice: { locationId: string | null; newLocation: string | null },
): Promise<string | null> {
  if (!choice.newLocation) {
    const { rowCount } = await client.query("select 1 from public.locations where id = $1 and is_active", [choice.locationId]);
    return rowCount ? choice.locationId : null;
  }
  const name = choice.newLocation;
  // Two people adding the same new location at once take turns here.
  await client.query("select pg_advisory_xact_lock(hashtext('location-name:' || lower($1)))", [name]);
  const found = await client.query(
    `select id, is_active from public.locations
      where lower(regexp_replace(btrim(name), '\\s+', ' ', 'g')) = lower($1)
      order by is_active desc limit 1`,
    [name],
  );
  if (found.rowCount) {
    if (!found.rows[0].is_active) await client.query("update public.locations set is_active = true where id = $1", [found.rows[0].id]);
    return found.rows[0].id;
  }
  const added = await client.query("insert into public.locations (name) values ($1) returning id", [name]);
  return added.rows[0].id;
}

/** Every active location, A–Z (for the location dropdown). */
export async function listLocations(): Promise<Location[]> {
  const { rows } = await db().query("select id, name from public.locations where is_active order by name");
  return rows;
}
