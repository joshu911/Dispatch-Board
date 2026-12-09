/**
 * Jobcards — used by schedule and export.
 *
 * To connect the backend: set NEXT_PUBLIC_USE_MOCK_DATA=false and make sure
 *   GET   {API_BASE_URL}/jobcards          → list of jobcards
 *   PATCH {API_BASE_URL}/jobcards/:id      → update one jobcard
 * answer. If the backend's field names differ from the `Job` type, change
 * `jobFromApi` / `jobPatchToApi` below — they are the ONLY place that knows backend field names.
 */
import { api } from "@/lib/api/client";
import { USE_MOCK_DATA } from "@/lib/api/config";
import { endpoints } from "@/lib/api/endpoints";
import { MOCK_JOBS } from "./mock-data";
import type { Job } from "./types";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function jobFromApi(row: any): Job {
  return {
    id: row.id ?? row.jc_ref, // adjust if your table uses a different reference column
    client: row.client ?? "",
    service: row.service,
    technician: row.technician ?? "",
    location: row.location ?? "",
    date: row.date,
    time: row.time,
    duration: Number(row.duration ?? 60),
    status: row.status ?? "Scheduled",
    notes: row.notes ?? "",
    source: row.source ?? "",
    receivedAt: row.receivedAt,
    assignedBy: row.assignedBy,
    assignedAt: row.assignedAt,
  };
}

/** Translate a front-end change into what the backend expects. */
export function jobPatchToApi(patch: Partial<Job>) {
  return patch;
}

export async function getJobs(): Promise<Job[]> {
  if (USE_MOCK_DATA) return MOCK_JOBS;
  const rows = await api.get<unknown[]>(endpoints.jobs);
  return rows.map(jobFromApi);
}

export async function updateJob(id: string, patch: Partial<Job>): Promise<void> {
  if (USE_MOCK_DATA) return; // placeholder mode: the change only lives in memory
  await api.patch(endpoints.job(id), jobPatchToApi(patch));
}
