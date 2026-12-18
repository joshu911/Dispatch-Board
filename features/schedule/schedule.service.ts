/**
 * Data that only the Schedule page needs (jobs & technicians come from the shared dispatch services).
 * Backend: GET {API_BASE_URL}/schedule/leave-count?date=YYYY-MM-DD → { "count": 2 }
 */
import { api } from "@/lib/api/client";
import { endpoints } from "@/lib/api/endpoints";

/** How many technicians are on approved leave on `date` (the "Technicians on leave" tile). */
export async function getLeaveCount(date: string): Promise<number> {
  const body = await api.get<{ count: number }>(endpoints.scheduleLeaveCount(date));
  return body.count;
}
