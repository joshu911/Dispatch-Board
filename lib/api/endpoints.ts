/**
 * Every backend URL the app uses, in one place.
 * Paths are appended to API_BASE_URL (see config.ts).
 */
export const endpoints = {
  jobs: "/jobcards",
  job: (id: string) => `/jobcards/${encodeURIComponent(id)}`,
  technicians: "/technicians",
  leaveRecords: "/leave",
  weeklyAssignments: "/location-assignments",
  scheduleLeaveCount: (date: string) => `/schedule/leave-count?date=${encodeURIComponent(date)}`,
} as const;
