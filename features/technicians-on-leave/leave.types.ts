export type LeaveStatus = "Approved" | "Pending" | "Rejected";

export type LeaveRecord = {
  id: string;
  technician: string;
  role: string;
  location: string;
  type: string; // "Annual leave", "Sick leave", "Off day", ...
  start: string; // YYYY-MM-DD
  end: string; // YYYY-MM-DD
  status: LeaveStatus;
  notes: string;
};
