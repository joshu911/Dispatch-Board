import { timeLabel } from "@/lib/date";
import type { Job, Technician } from "@/lib/dispatch/types";
import { CSV_HEADERS } from "./export.config";

/** Number of days from `from` to `to` (both YYYY-MM-DD). */
export const rangeDays = (from: string, to: string) =>
  Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);

const toRow = (job: Job, technicians: Technician[]) => {
  const tech = technicians.find((t) => t.id === job.technicianId);
  return [
    job.technician || "Unassigned",
    tech?.role || "",
    job.location,
    job.date ?? "",
    job.ref,
    job.client,
    job.service,
    job.time ? timeLabel(job.time) : "",
    String(job.duration),
    job.status,
  ];
};

/**
 * Jobcard text can come from emails. A cell starting with = + - @ (or a tab) would run as a
 * formula when the CSV is opened in Excel, so such cells get a leading apostrophe.
 */
const safeCell = (value: string) => (/^[=+\-@\t\r]/.test(value) ? `'${value}` : value);

export function buildScheduleCsv(jobs: Job[], technicians: Technician[]) {
  const rows = [[...CSV_HEADERS], ...jobs.map((j) => toRow(j, technicians))];
  return rows.map((r) => r.map((v) => `"${safeCell(v).replaceAll('"', '""')}"`).join(",")).join("\n");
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
