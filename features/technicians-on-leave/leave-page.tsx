"use client";

import { Clock3, Plus, ShieldCheck, Users } from "lucide-react";
import { DataState, DataTableCard, PageHeader, StatCard, StatusPill, type Column } from "@/components/shared";
import { fmtShortDate } from "@/lib/date";
import { useDispatchData } from "@/lib/dispatch/dispatch-provider";
import { useAsync } from "@/lib/use-async";
import { getLeaveRecords } from "./leave.service";
import type { LeaveRecord, LeaveStatus } from "./leave.types";

const statusTone = (status: LeaveStatus) =>
  status === "Approved" ? "completed" : status === "Rejected" ? "cancelled" : "pending";

const columns: Column<LeaveRecord>[] = [
  {
    header: "TECHNICIAN",
    cell: (r) => (
      <>
        <div className="font-semibold">{r.technician}</div>
        <div className="mt-1 text-[10px] text-muted-foreground">{r.role}</div>
      </>
    ),
  },
  { header: "LOCATION", cell: (r) => r.location },
  { header: "LEAVE TYPE", cell: (r) => r.type },
  { header: "DATES", cell: (r) => `${fmtShortDate(r.start)} – ${fmtShortDate(r.end)}` },
  { header: "STATUS", cell: (r) => <StatusPill tone={statusTone(r.status)}>{r.status}</StatusPill> },
  { header: "NOTES", cell: (r) => <span className="text-muted-foreground">{r.notes}</span> },
];

export function LeavePage() {
  // Reloads by itself whenever leave changes anywhere (live connection).
  const { leaveVersion } = useDispatchData();
  const { data, loading, error, reload } = useAsync(getLeaveRecords, [leaveVersion]);
  const records = data ?? [];

  return (
    <>
      <PageHeader
        eyebrow="TEAM AVAILABILITY"
        title="Technicians on leave"
        description="Review leave requests and upcoming technician availability."
      />
      <DataState loading={loading && !data} error={error} onRetry={reload}>
        <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <StatCard icon={Users} label="Leave records" value={records.length} detail="Across your team" />
          <StatCard
            icon={ShieldCheck}
            label="Approved"
            value={records.filter((r) => r.status === "Approved").length}
            detail="Confirmed absences"
          />
          <StatCard
            icon={Clock3}
            label="Pending review"
            value={records.filter((r) => r.status === "Pending").length}
            detail="Needs your attention"
          />
        </div>
        <DataTableCard
          title="Leave requests"
          action={
            <button
              className="primary-button"
              onClick={() => window.alert("Leave request form is coming in a later phase.")}
            >
              <Plus size={14} /> Add leave
            </button>
          }
          columns={columns}
          rows={records}
          getRowKey={(r) => r.id}
          minWidth={800}
          emptyText="No leave records."
        />
      </DataState>
    </>
  );
}
