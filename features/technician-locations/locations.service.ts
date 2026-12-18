/**
 * Weekly technician → location assignments for the "Technician Locations" page.
 * Backend: GET {API_BASE_URL}/location-assignments → { weekStart, weekEnd, assignments: [...] }
 * (handler: app/api/location-assignments/route.ts)
 */
import { api } from "@/lib/api/client";
import { endpoints } from "@/lib/api/endpoints";
import type { WeeklyAssignments } from "./locations.types";

export async function getWeeklyAssignments(): Promise<WeeklyAssignments> {
  return api.get<WeeklyAssignments>(endpoints.weeklyAssignments);
}
