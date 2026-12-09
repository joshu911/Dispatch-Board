/** Schedule page settings you may want to tweak. */

/** The columns of the grid. A job lands in the first bucket where from <= hour < to. */
export const TIME_BUCKETS = [
  { label: "8 AM – 10 AM", from: 8, to: 10 },
  { label: "10 AM – 12 PM", from: 10, to: 12 },
  { label: "12 PM – 2 PM", from: 12, to: 14 },
  { label: "2 PM – 5 PM", from: 14, to: 17 },
] as const;

/** First option of each filter dropdown (means "don't filter"). */
export const ALL_LOCATIONS = "All locations";
export const ALL_JOB_TYPES = "All job types";
