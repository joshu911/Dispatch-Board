/**
 * Shared domain types — used by MORE THAN ONE page (schedule, locations, export).
 * Types that belong to a single page live inside that page's folder in /features.
 */

export const SERVICE_TYPES = ["Valuation", "Installation", "De-installation", "Inspection"] as const;
export type ServiceType = (typeof SERVICE_TYPES)[number];

export type JobStatus = "Scheduled" | "In progress" | "Completed" | "Pending" | "Cancelled";

export type Job = {
  id: string; // jobcard reference, e.g. "JC12345"
  client: string;
  service: ServiceType;
  technician: string; // technician name (matches Technician.name)
  location: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:mm
  duration: number; // minutes
  status: JobStatus;
  notes: string;
  source: string; // where the jobcard came from, e.g. "Eezy Track import"
  // Activity history shown in the job drawer (display strings — format them in the mapper).
  receivedAt?: string;
  assignedBy?: string;
  assignedAt?: string;
};

export type AvatarColor = "blue" | "violet" | "amber" | "rose" | "green" | "slate" | "cyan";

export type Technician = {
  name: string;
  role: string;
  location: string;
  initials: string;
  color: AvatarColor;
};
