import type { StatusTone } from "@/components/shared";
import type { Job, JobStatus, ServiceType } from "@/lib/dispatch/types";
import { TIME_BUCKETS } from "./schedule.config";

/** Which grid column a start time belongs to (-1 if outside working hours). */
export const bucketIndexFor = (time: string) => {
  const hour = Number(time.split(":")[0]);
  return TIME_BUCKETS.findIndex((b) => hour >= b.from && hour < b.to);
};

/** The existing jobcard that already occupies the same technician + start time, if any. */
export const findConflict = (job: Job, dayJobs: Job[]) =>
  dayJobs.find((j) => j.technician === job.technician && j.id !== job.id && j.time === job.time);

/** CSS class for a job card's colour (see .service-* in schedule.css). */
export const serviceClass = (service: ServiceType) => `service-${service.toLowerCase().replaceAll(" ", "-")}`;

export const statusTone = (status: JobStatus): StatusTone => status.toLowerCase().replace(" ", "-") as StatusTone;
