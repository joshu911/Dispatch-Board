export type LeaveStatus = "Approved" | "Pending" | "Rejected";

/** The leave types the form offers. "Other" needs a note saying what it is. */
export const LEAVE_TYPES = ["Annual leave", "Sick leave", "Paternity leave", "Maternity leave", "Other"] as const;
export type LeaveType = (typeof LEAVE_TYPES)[number];

export type LeaveRecord = {
  id: string;
  technicianId: string;
  technician: string;
  role: string;
  location: string;
  type: string; // one of LEAVE_TYPES (older records may hold other text)
  start: string; // YYYY-MM-DD, first day of leave
  end: string; // YYYY-MM-DD, last day of leave
  status: LeaveStatus;
  notes: string;
};

/** What the "Add leave" form sends to POST /api/leave. */
export type NewLeaveInput = {
  technicianId: string;
  type: LeaveType;
  start: string;
  end: string;
  notes: string;
};
