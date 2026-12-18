"use client";

import { ArrowRight, Download, ShieldCheck, Users } from "lucide-react";
import { useRouter } from "next/navigation";
import { StatCard } from "@/components/shared";
import { useDispatchData } from "@/lib/dispatch/dispatch-provider";
import { ROUTES } from "@/lib/dispatch/navigation";
import { useAsync } from "@/lib/use-async";
import { getLeaveCount } from "../schedule.service";

/** The three tiles above the grid. */
export function ScheduleSummary() {
  const router = useRouter();
  const { assignedJobs, selectedDate, leaveVersion } = useDispatchData();
  // Re-counted when the day changes or leave changes anywhere (live connection).
  const leave = useAsync(
    () => (selectedDate ? getLeaveCount(selectedDate) : Promise.resolve(null)),
    [selectedDate, leaveVersion],
  );

  return (
    <div className="mt-6 grid grid-cols-2 gap-3 xl:grid-cols-3">
      <StatCard
        icon={Users}
        label="Technicians scheduled"
        value={new Set(assignedJobs.map((j) => j.technicianId)).size}
        detail="Across all locations"
      />
      <StatCard
        icon={ShieldCheck}
        label="Technicians on leave"
        value={leave.data ?? "—"}
        detail="Approved leave this day"
      />
      <button onClick={() => router.push(ROUTES.export)} className="summary-card export-summary text-left">
        <span className="summary-icon">
          <Download size={17} />
        </span>
        <span className="mt-3 block text-xs text-muted-foreground">Export schedule</span>
        <span className="mt-1 flex items-center gap-1 text-sm font-semibold text-primary">
          Download report <ArrowRight size={14} />
        </span>
      </button>
    </div>
  );
}
