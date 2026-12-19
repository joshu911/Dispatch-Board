/**
 * Leave records.
 *   GET  {API_BASE_URL}/leave              → LeaveRecord[] for the leave page
 *   GET  {API_BASE_URL}/leave?from&to      → approved leave overlapping those dates (used by the schedule grid)
 *   POST {API_BASE_URL}/leave              → record approved leave → { record, jobsMovedToReview }
 * Handler: app/api/leave/route.ts. Every open screen picks up new leave through the live connection.
 */
import { api } from "@/lib/api/client";
import { endpoints } from "@/lib/api/endpoints";
import type { LeaveRecord, NewLeaveInput } from "./leave.types";

export async function getLeaveRecords(): Promise<LeaveRecord[]> {
  return api.get<LeaveRecord[]>(endpoints.leaveRecords);
}

/** Approved leave that overlaps `from`–`to` (YYYY-MM-DD). */
export async function getApprovedLeave(from: string, to: string): Promise<LeaveRecord[]> {
  return api.get<LeaveRecord[]>(endpoints.leaveBetween(from, to));
}

/** Records approved leave. Returns the saved record and how many booked jobs moved to "Needs review". */
export async function createLeave(input: NewLeaveInput): Promise<{ record: LeaveRecord; jobsMovedToReview: number }> {
  return api.post<{ record: LeaveRecord; jobsMovedToReview: number }>(endpoints.leaveRecords, input);
}
