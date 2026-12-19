"use client";

import "./leave.css";
import { CalendarClock, Plus, UserMinus, Users } from "lucide-react";
import { useState } from "react";
import { DataState, DataTableCard, PageHeader, StatCard, StatusPill, type Column } from "@/components/shared";
import { useToast } from "@/components/shared/toast";
import { fmtShortDate } from "@/lib/date";
import { useDispatchData } from "@/lib/dispatch/dispatch-provider";
import { useAsync } from "@/lib/use-async";
import { LeaveFormDrawer } from "./components/leave-form-drawer";
import { getLeaveRecords } from "./leave.service";
import type { LeaveRecord, LeaveStatus } from "./leave.types";

const statusTone = (status: LeaveStatus) =>
  status === "Approved" ? "completed" : status === "Rejected" ? "cancelled" : "pending";

export function LeavePage() {
  // Reloads by itself whenever leave changes anywhere (live connection).
  const { leaveVersion, technicians, today } = useDispatchData();
  const { showToast } = useToast();
  const { data, loading, error, reload } = useAsync(getLeaveRecords, [leaveVersion]);
  const [adding, setAdding] = useState(false);
  const records = data ?? [];

  const isOnLeaveToday = (r: LeaveRecord) => r.status === "Approved" && !!today && r.start <= today && r.end >= today;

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
    { header: "LOCATION", cell: (r) => r.location || "—" },
    { header: "LEAVE TYPE", cell: (r) => r.type },
    { header: "DATES", cell: (r) => `${fmtShortDate(r.start)} – ${fmtShortDate(r.end)}` },
    {
      header: "STATUS",
      cell: (r) => (
        <span className="flex items-center">
          <StatusPill tone={statusTone(r.status)}>{r.status}</StatusPill>
          {isOnLeaveToday(r) && <span className="leave-now-pill">On leave now</span>}
        </span>
      ),
    },
    { header: "NOTES", cell: (r) => <span className="text-muted-foreground">{r.notes || "—"}</span> },
  ];

  return (
    <>
      <PageHeader
        eyebrow="TEAM AVAILABILITY"
        title="Technicians on leave"
        description="Record leave and see who is unavailable, today and coming up."
      />
      <DataState loading={loading && !data} error={error} onRetry={reload}>
        <div className="mt-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <StatCard
            icon={UserMinus}
            label="On leave today"
            value={records.filter(isOnLeaveToday).length}
            detail="Unavailable for jobs"
          />
          <StatCard
            icon={CalendarClock}
            label="Upcoming"
            value={records.filter((r) => r.status === "Approved" && !!today && r.start > today).length}
            detail="Leave starting later"
          />
          <StatCard icon={Users} label="Leave records" value={records.length} detail="Current, upcoming and recent" />
        </div>
        <DataTableCard
          title="Leave records"
          action={
            <button className="primary-button" onClick={() => setAdding(true)} disabled={!technicians.length}>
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

      {adding && (
        <LeaveFormDrawer
          technicians={technicians}
          today={today}
          onClose={() => setAdding(false)}
          onAdded={(record, moved) => {
            setAdding(false);
            const until = fmtShortDate(record.end);
            showToast(
              moved
                ? `${record.technician} is on leave until ${until}. ${moved} booked ${moved === 1 ? "job" : "jobs"} moved to Needs review.`
                : `${record.technician} is on leave until ${until}.`,
            );
          }}
        />
      )}
    </>
  );
}
