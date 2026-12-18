/** Everything you might want to tweak about the export, in one place. */

/** The default date range is "today" → today + this many days. */
export const DEFAULT_RANGE_DAYS = 6;

/** Longest range one export can cover (the API allows up to 92 days per request). */
export const MAX_RANGE_DAYS = 92;

/** CSV column headers, in order. Keep in sync with `toRow` in export.helpers.ts. */
export const CSV_HEADERS = [
  "Technician",
  "Role",
  "Location",
  "Schedule date",
  "Jobcard reference",
  "Client",
  "Service type",
  "Start time",
  "Duration (minutes)",
  "Status",
] as const;

/** The checklist shown on the page under "Included in your export". */
export const INCLUDED_ITEMS = [
  "Technician, role and location",
  "Jobcard and client details",
  "Service, start time and duration",
  "Status and schedule date",
] as const;

export const csvFileName = (from: string, to: string) => `eezy-track-${from}-to-${to}.csv`;
