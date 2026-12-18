/**
 * Jobcards — used by schedule and export.
 *   GET   {API_BASE_URL}/jobcards?from&to[&undated=1]   → Job[]
 *   PATCH {API_BASE_URL}/jobcards/:id  { version, changes } → Job   (409 if someone else saved first)
 */
import { api } from "@/lib/api/client";
import { endpoints } from "@/lib/api/endpoints";
import type { Job, JobChanges } from "./types";

/** Jobs scheduled from `from` to `to` (inclusive). `undated` also returns Pending jobcards with no date yet. */
export async function getJobs(from: string, to: string, { undated = false } = {}): Promise<Job[]> {
  return api.get<Job[]>(endpoints.jobs(from, to, undated));
}

/**
 * Saves changes to one jobcard. `version` is the version the dispatcher was looking at;
 * if someone else saved in between, this throws ApiError 409 and `error.body.job` is the latest copy.
 */
export async function saveJob(id: string, version: number, changes: JobChanges): Promise<Job> {
  return api.patch<Job>(endpoints.job(id), { version, changes });
}
