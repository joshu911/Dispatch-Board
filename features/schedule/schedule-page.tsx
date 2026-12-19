"use client";

import "./schedule.css";
import { DataState, PageHeader, useToast } from "@/components/shared";
import { weekdayUpper } from "@/lib/date";
import { useMemo } from "react";
import { weekEnd, weekStart } from "@/lib/date";
import { useDispatchData } from "@/lib/dispatch/dispatch-provider";
import { useAsync } from "@/lib/use-async";
import type { JobChanges } from "@/lib/dispatch/types";
import { DateNavigator } from "./components/date-navigator";
import { DoubleBookedPanel } from "./components/double-booked-panel";
import { JobDetailDrawer } from "./components/job-detail-drawer";
import { ScheduleGrid } from "./components/schedule-grid";
import { ScheduleSummary } from "./components/schedule-summary";
import { ScheduleToolbar } from "./components/schedule-toolbar";
import { getLeaveBetween, type GridLeave } from "./schedule.service";
import { useScheduleView } from "./use-schedule-view";

/** The Schedule page: wires shared data (useDispatchData) to this page's own components. */
export function SchedulePage() {
  const { selectedDate, assignedJobs, pendingJobs, technicians, loading, error, reload, updateJob, live, leaveVersion } =
    useDispatchData();

  // Approved leave for the week on screen; reloads when the week changes or leave changes anywhere.
  const from = selectedDate ? weekStart(selectedDate) : "";
  const to = selectedDate ? weekEnd(selectedDate) : "";
  const weekLeave = useAsync(() => (from ? getLeaveBetween(from, to) : Promise.resolve([])), [from, to, leaveVersion]);
  const leaveByTech = useMemo(() => {
    const map = new Map<string, GridLeave>();
    for (const l of weekLeave.data ?? []) if (l.start <= selectedDate && l.end >= selectedDate) map.set(l.technicianId, l);
    return map;
  }, [weekLeave.data, selectedDate]);
  const { showToast } = useToast();
  const view = useScheduleView();

  const handleUpdate = async (changes: JobChanges, baseVersion: number) => {
    if (!view.selectedJob) return false;
    const { id, ref } = view.selectedJob;
    const saved = await updateJob(id, changes, baseVersion);
    if (saved) showToast(changes.status === "Cancelled" ? `${ref} cancelled` : `${ref} saved`);
    return saved;
  };

  return (
    <>
      <PageHeader
        eyebrow={selectedDate ? `${weekdayUpper(selectedDate)} · DAILY OPERATIONS` : "DAILY OPERATIONS"}
        title="Dispatch schedule"
        description="Coordinate field teams and keep every job moving."
        actions={<DateNavigator />}
      />
      <DataState loading={loading} error={error} onRetry={reload}>
        <ScheduleSummary />
        <ScheduleToolbar
          search={view.search}
          onSearch={view.setSearch}
          locations={view.locations}
          locationFilter={view.locationFilter}
          onLocationFilter={view.setLocationFilter}
          typeFilter={view.typeFilter}
          onTypeFilter={view.setTypeFilter}
          weekView={view.weekView}
          onWeekView={view.setWeekView}
        />
        <div className="mt-4 grid grid-cols-1 items-start gap-4 xl:grid-cols-[minmax(0,1fr)_300px]">
          <ScheduleGrid
            technicians={view.visibleTechs}
            locations={view.locations}
            assignedJobs={assignedJobs}
            leaveByTech={leaveByTech}
            typeFilter={view.typeFilter}
            onSelectJob={(job) => view.openJob(job.id)}
            live={live}
          />
          <DoubleBookedPanel
            pendingJobs={pendingJobs}
            open={view.doubleBookedOpen}
            onToggle={view.toggleDoubleBooked}
            onSelectJob={(job) => view.openJob(job.id)}
          />
        </div>
      </DataState>
      {view.selectedJob && (
        <JobDetailDrawer
          key={view.selectedJob.id}
          job={view.selectedJob}
          technicians={technicians}
          onClose={view.closeJob}
          onUpdate={handleUpdate}
        />
      )}
    </>
  );
}
