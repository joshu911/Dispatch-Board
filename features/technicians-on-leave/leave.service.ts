/**
 * Leave records for the "Technicians on Leave" page.
 * Backend: GET {API_BASE_URL}/leave → LeaveRecord[] (handler: app/api/leave/route.ts)
 */
import { api } from "@/lib/api/client";
import { endpoints } from "@/lib/api/endpoints";
import type { LeaveRecord } from "./leave.types";

export async function getLeaveRecords(): Promise<LeaveRecord[]> {
  return api.get<LeaveRecord[]>(endpoints.leaveRecords);
}
