/**
 * Shared domain types — used by MORE THAN ONE page (schedule, locations, export)
 * and by the API routes in app/api, which send exactly these shapes.
 * Types that belong to a single page live inside that page's folder in /features.
 */

export const SERVICE_TYPES = ["Valuation", "Installation", "De-installation", "Inspection"] as const;
export type ServiceType = (typeof SERVICE_TYPES)[number];

export const JOB_STATUSES = ["Scheduled", "In progress", "Completed", "Pending", "Cancelled"] as const;
export type JobStatus = (typeof JOB_STATUSES)[number];

/** Set by the database: "overlap" = clashes with another job, "leave" = tech on approved leave that day. */
export type ConflictType = "overlap" | "leave";

export type Job = {
  id: string; // database id — used for saving, never shown
  ref: string; // jobcard reference shown to people, e.g. "JC12345"
  service: ServiceType;
  technicianId: string | null; // null = not assigned yet
  technician: string; // technician name ("" when not assigned)
  locationId: string | null;
  location: string; // location name ("" when unknown)
  date: string | null; // YYYY-MM-DD, null = not scheduled yet
  time: string | null; // HH:mm, null = not scheduled yet
  duration: number; // minutes
  status: JobStatus;
  notes: string;
  source: string; // where the jobcard came from, e.g. "Email"
  receivedAt?: string; // ISO timestamp
  assignedBy?: string;
  assignedAt?: string; // ISO timestamp
  conflictType: ConflictType | null;
  conflictJobRef: string | null; // ref of the job it clashes with
  version: number; // goes up on every save; used to catch edits made by someone else meanwhile
};

/** The fields a dispatcher can change on a jobcard. */
export type JobChanges = Partial<Pick<Job, "technicianId" | "date" | "time" | "duration" | "status" | "notes">>;

export const TECHNICIAN_ROLES = ["Technician", "Supervisor", "Trainee", "Rider", "QC"] as const;
export type TechnicianRole = (typeof TECHNICIAN_ROLES)[number];

export type AvatarColor = "blue" | "violet" | "amber" | "rose" | "green" | "slate" | "cyan";

export type Technician = {
  id: string;
  name: string;
  role: TechnicianRole;
  locationId: string | null;
  location: string; // location name, NO_LOCATION when not set
  baseSpot: string; // exact place within the location, e.g. "Quickmart" ("" when none)
  assignedFrom: string; // YYYY-MM-DD, first day at the location
  assignedUntil: string | null; // YYYY-MM-DD, last day at the location; null = no end date
  initials: string; // worked out in the browser
  color: AvatarColor; // worked out in the browser, stays the same for each tech
};

/** Group label for technicians who have no location yet. */
export const NO_LOCATION = "No location";

/**
 * What the live connection (/api/live) sends. Built on the server in lib/server/live.ts.
 *   jobcard → one jobcard changed (job is null when it was deleted)
 *   reload  → another table changed ("technicians", "locations", "technician_leave", or "*" = everything)
 *   status  → whether the server's own link to the database is up
 */
export type LiveEvent =
  | { kind: "jobcard"; op: "INSERT" | "UPDATE" | "DELETE"; id: string; job: Job | null }
  | { kind: "reload"; table: string }
  | { kind: "status"; live: boolean };
