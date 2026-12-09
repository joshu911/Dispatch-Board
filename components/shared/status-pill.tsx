import type { ReactNode } from "react";

export type StatusTone = "scheduled" | "in-progress" | "completed" | "cancelled" | "pending";

/** Rounded status label. `tone` picks the colour (styles live in globals.css as .status-<tone>). */
export function StatusPill({ tone, children }: { tone: StatusTone; children: ReactNode }) {
  return <span className={`status-pill status-${tone}`}>{children}</span>;
}
