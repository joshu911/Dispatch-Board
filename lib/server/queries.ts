/**
 * SERVER ONLY — every database read and write the app makes, in one place.
 * This is the only file that knows table and column names; it returns the exact
 * shapes in lib/dispatch/types.ts and the page types in /features.
 */
import type { LeaveRecord } from "@/features/technicians-on-leave/leave.types";
import type { WeeklyAssignments } from "@/features/technician-locations/locations.types";
import { JOB_STATUSES, type Job, type JobChanges } from "@/lib/dispatch/types";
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
};

// ---------------------------------------------------------------------------
// Jobcards
// ---------------------------------------------------------------------------

const JOB_SELECT = `
  select j.id,
         j.jc_ref                              as ref,
         j.client,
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

export async function listTechnicians(): Promise<TechnicianRow[]> {
  const { rows } = await db().query(
    `select t.id,
            t.full_name             as name,
            t.role,
            t.location_id           as "locationId",
            coalesce(l.name, '')    as location,
            t.base_spot             as "baseSpot"
     from public.technicians t
     left join public.locations l on l.id = t.location_id
     where t.is_active
     order by l.name nulls last, t.full_name`,
  );
  return rows;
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

/** Leave that ends today or later, plus the last 60 days for reference. */
export async function listLeave(): Promise<LeaveRecord[]> {
  const { rows } = await db().query(
    `select l.id,
            t.full_name                          as technician,
            t.role,
            coalesce(loc.name, '')               as location,
            l.leave_type                         as type,
            to_char(l.start_date, 'YYYY-MM-DD')  as start,
            to_char(l.end_date, 'YYYY-MM-DD')    as "end",
            l.status,
            l.notes
     from public.technician_leave l
     join public.technicians t on t.id = l.technician_id
     left join public.locations loc on loc.id = t.location_id
     where l.end_date >= $1::date - 60
     order by l.start_date desc, t.full_name`,
    [nairobiToday()],
  );
  return rows;
}

// ---------------------------------------------------------------------------
// Locations
// ---------------------------------------------------------------------------

/** Where each active technician works, for the current week (Monday–Sunday, Nairobi time). */
export async function weeklyAssignments(): Promise<WeeklyAssignments> {
  const today = nairobiToday();
  const weekday = (new Date(`${today}T12:00:00Z`).getUTCDay() + 6) % 7; // Monday = 0
  const shift = (days: number) => {
    const d = new Date(`${today}T12:00:00Z`);
    d.setUTCDate(d.getUTCDate() + days);
    return d.toISOString().slice(0, 10);
  };
  const techs = await listTechnicians();
  return {
    weekStart: shift(-weekday),
    weekEnd: shift(6 - weekday),
    assignments: techs.map((t) => ({ technician: t.name, role: t.role, location: t.location })),
  };
}
