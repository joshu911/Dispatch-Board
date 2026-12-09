import { Clock3 } from "lucide-react";
import { timeLabel } from "@/lib/date";
import type { Job } from "@/lib/dispatch/types";
import { serviceClass } from "../schedule.helpers";

/** One jobcard tile inside a grid cell. */
export function JobCard({ job, onSelect }: { job: Job; onSelect: (job: Job) => void }) {
  return (
    <button
      onClick={() => onSelect(job)}
      className={`job-card ${serviceClass(job.service)} ${job.status === "In progress" ? "job-in-progress" : ""}`}
    >
      <span className="flex items-center justify-between gap-1">
        <b>{job.id}</b>
        <span className="job-time">
          <Clock3 size={10} />
          {timeLabel(job.time)}
        </span>
      </span>
      <span className="job-service">{job.service}</span>
      <span className="job-client">
        {job.location} · {job.client}
      </span>
    </button>
  );
}
