import { AlertTriangle, Clock3 } from "lucide-react";
import { timeLabel } from "@/lib/date";
import type { Job } from "@/lib/dispatch/types";
import { conflictReason, serviceClass } from "../schedule.helpers";

/** One jobcard tile inside a grid cell. A red mark shows when the database flagged a clash or leave. */
export function JobCard({ job, onSelect }: { job: Job; onSelect: (job: Job) => void }) {
  const warning = job.conflictType ? conflictReason(job) : null;
  return (
    <button
      onClick={() => onSelect(job)}
      title={warning ?? undefined}
      className={`job-card ${serviceClass(job.service)} ${job.status === "In progress" ? "job-in-progress" : ""} ${warning ? "job-flagged" : ""}`}
    >
      <span className="flex items-center justify-between gap-1">
        <b className="flex items-center gap-1">
          {warning && <AlertTriangle size={10} className="job-flag-icon" aria-label={warning} />}
          {job.ref}
        </b>
        {job.time && (
          <span className="job-time">
            <Clock3 size={10} />
            {timeLabel(job.time)}
          </span>
        )}
      </span>
      <span className="job-service">{job.service}</span>
      <span className="job-client">{[job.location, job.client].filter(Boolean).join(" · ")}</span>
    </button>
  );
}
