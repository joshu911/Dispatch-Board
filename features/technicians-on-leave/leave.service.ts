/**
 * Leave records for the "Technicians on Leave" page.
 *
 * Backend: GET {API_BASE_URL}/leave → LeaveRecord[]
 * If field names differ, change `leaveFromApi` — the only place that knows backend field names.
 */
import { api } from "@/lib/api/client";
import { USE_MOCK_DATA } from "@/lib/api/config";
import { endpoints } from "@/lib/api/endpoints";
import { LEAVE_PLACEHOLDER } from "./leave.data";
import type { LeaveRecord } from "./leave.types";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function leaveFromApi(row: any): LeaveRecord {
  return {
    id: String(row.id),
    technician: row.technician ?? row.tech ?? "",
    role: row.role ?? "",
    location: row.location ?? "",
    type: row.type ?? "",
    start: row.start,
    end: row.end,
    status: row.status ?? "Pending",
    notes: row.notes ?? "",
  };
}

export async function getLeaveRecords(): Promise<LeaveRecord[]> {
  if (USE_MOCK_DATA) return LEAVE_PLACEHOLDER;
  const rows = await api.get<unknown[]>(endpoints.leaveRecords);
  return rows.map(leaveFromApi);
}
