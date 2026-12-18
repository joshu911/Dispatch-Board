/** Schedule page settings you may want to tweak. */

/**
 * The columns of the grid. A job lands in the first bucket where from <= hour < to.
 * The first and last columns are open-ended so an early or late job is never hidden.
 */
export const TIME_BUCKETS = [
  { label: "Until 10 AM", from: 0, to: 10 },
  { label: "10 AM – 12 PM", from: 10, to: 12 },
  { label: "12 PM – 2 PM", from: 12, to: 14 },
  { label: "2 PM onwards", from: 14, to: 24 },
] as const;

/** First option of each filter dropdown (means "don't filter"). */
export const ALL_LOCATIONS = "All locations";
export const ALL_JOB_TYPES = "All job types";
