/** PLACEHOLDER weekly assignments. Only locations.service.ts imports this; delete once the backend is live. */
import { MOCK_TECHNICIANS } from "@/lib/dispatch/mock-data";
import type { WeeklyAssignments } from "./locations.types";

export const WEEKLY_ASSIGNMENTS_PLACEHOLDER: WeeklyAssignments = {
  weekStart: "2026-12-07",
  weekEnd: "2026-12-13",
  assignments: MOCK_TECHNICIANS.map(({ name, role, location }) => ({ technician: name, role, location })),
};
