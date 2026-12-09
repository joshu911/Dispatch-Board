/**
 * Weekly technician → location assignments for the "Technician Locations" page.
 *
 * Backend: GET {API_BASE_URL}/location-assignments → { weekStart, weekEnd, assignments: [...] }
 * If field names differ, change `weeklyAssignmentsFromApi` — the only place that knows backend field names.
 */
import { api } from "@/lib/api/client";
import { USE_MOCK_DATA } from "@/lib/api/config";
import { endpoints } from "@/lib/api/endpoints";
import { WEEKLY_ASSIGNMENTS_PLACEHOLDER } from "./locations.data";
import type { WeeklyAssignments } from "./locations.types";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export function weeklyAssignmentsFromApi(body: any): WeeklyAssignments {
  return {
    weekStart: body.weekStart,
    weekEnd: body.weekEnd,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    assignments: (body.assignments ?? []).map((a: any) => ({
      technician: a.technician ?? a.name ?? "",
      role: a.role ?? "",
      location: a.location ?? "",
    })),
  };
}

export async function getWeeklyAssignments(): Promise<WeeklyAssignments> {
  if (USE_MOCK_DATA) return WEEKLY_ASSIGNMENTS_PLACEHOLDER;
  return weeklyAssignmentsFromApi(await api.get<unknown>(endpoints.weeklyAssignments));
}
