import { timeLabel } from "@/lib/date";
import type { Job, Technician } from "@/lib/dispatch/types";
import { CSV_HEADERS } from "./export.config";

export const jobsInRange = (jobs: Job[], from: string, to: string) =>
  jobs.filter((j) => j.date >= from && j.date <= to);

const toRow = (job: Job, technicians: Technician[]) => {
  const tech = technicians.find((t) => t.name === job.technician);
  return [
    job.technician,
    tech?.role || "",
    job.location,
    job.date,
    job.id,
    job.client,
    job.service,
    timeLabel(job.time),
    String(job.duration),
    job.status,
  ];
};

export function buildScheduleCsv(jobs: Job[], technicians: Technician[]) {
  const rows = [[...CSV_HEADERS], ...jobs.map((j) => toRow(j, technicians))];
  return rows.map((r) => r.map((v) => `"${v.replaceAll('"', '""')}"`).join(",")).join("\n");
}

/** Triggers a browser download of `csv` as `fileName`. */
export function downloadCsv(fileName: string, csv: string) {
  const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  a.click();
  URL.revokeObjectURL(url);
}
