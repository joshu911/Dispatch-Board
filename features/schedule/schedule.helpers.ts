import type { StatusTone } from "@/components/shared";
import type { Job, JobStatus, ServiceType } from "@/lib/dispatch/types";
import { TIME_BUCKETS } from "./schedule.config";

/** Which grid column a start time belongs to (-1 if there is no time). */
export const bucketIndexFor = (time: string | null) => {
  if (!time) return -1;
  const hour = Number(time.split(":")[0]);
  return TIME_BUCKETS.findIndex((b) => hour >= b.from && hour < b.to);
};

/** Why a jobcard needs a dispatcher, in plain words (null when nothing is wrong). */
export const conflictReason = (job: Job): string | null => {
  if (job.conflictType === "overlap")
    return job.conflictJobRef ? `Clashes with ${job.conflictJobRef}` : "Clashes with another job";
  if (job.conflictType === "leave") return `${job.technician || "Technician"} is on leave that day`;
  if (job.status === "Pending" && !job.technicianId) return "No technician assigned yet";
  if (job.status === "Pending" && (!job.date || !job.time)) return "No date or time yet";
  return null;
};

/** CSS class for a job card's colour (see .service-* in schedule.css). */
export const serviceClass = (service: ServiceType) => `service-${service.toLowerCase().replaceAll(" ", "-")}`;

export const statusTone = (status: JobStatus): StatusTone => status.toLowerCase().replace(" ", "-") as StatusTone;
