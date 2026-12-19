/**
 * Every backend URL the app uses, in one place.
 * Paths are appended to API_BASE_URL (see config.ts). The handlers live in app/api/.
 */
const q = encodeURIComponent;

export const endpoints = {
  jobs: (from: string, to: string, undated = false) =>
    `/jobcards?from=${q(from)}&to=${q(to)}${undated ? "&undated=1" : ""}`,
  job: (id: string) => `/jobcards/${q(id)}`,
  technicians: "/technicians",
  technician: (id: string) => `/technicians/${q(id)}`,
  leaveRecords: "/leave",
  leaveBetween: (from: string, to: string) => `/leave?from=${q(from)}&to=${q(to)}`,
  locations: "/locations",
  scheduleLeaveCount: (date: string) => `/schedule/leave-count?date=${q(date)}`,
  live: "/live",
} as const;
