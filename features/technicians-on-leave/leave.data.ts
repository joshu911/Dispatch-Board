/** PLACEHOLDER leave records. Only leave.service.ts imports this; delete once the backend is live. */
import type { LeaveRecord } from "./leave.types";

export const LEAVE_PLACEHOLDER: LeaveRecord[] = [
  {
    id: "leave-1",
    technician: "Moses Ochieng",
    role: "Valuer",
    location: "Kikuyu",
    type: "Annual leave",
    start: "2026-12-08",
    end: "2026-12-12",
    status: "Approved",
    notes: "Family leave",
  },
  {
    id: "leave-2",
    technician: "Grace Njeri",
    role: "Elite",
    location: "Applewood",
    type: "Sick leave",
    start: "2026-12-08",
    end: "2026-12-09",
    status: "Pending",
    notes: "Medical appointment",
  },
  {
    id: "leave-3",
    technician: "Daniel Kibet",
    role: "Valuer",
    location: "YWCA",
    type: "Off day",
    start: "2026-12-10",
    end: "2026-12-10",
    status: "Approved",
    notes: "Scheduled day off",
  },
];
