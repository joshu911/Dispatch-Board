"use client";

import { MapPin, Plus } from "lucide-react";
import { DataState, DataTableCard, PageHeader, StatCard, type Column } from "@/components/shared";
import { fmtMonthDay, fmtMonthDayYear, fmtShortDate } from "@/lib/date";
import { useDispatchData } from "@/lib/dispatch/dispatch-provider";
import { useAsync } from "@/lib/use-async";
import { getWeeklyAssignments } from "./locations.service";
import type { LocationAssignment } from "./locations.types";

export function LocationsPage() {
  // Reloads by itself whenever technicians change (the shared list is refreshed live).
  const { technicians } = useDispatchData();
  const { data, loading, error, reload } = useAsync(getWeeklyAssignments, [technicians]);
  const assignments = data?.assignments ?? [];
  const locations = Array.from(new Set(assignments.map((a) => a.location)));

  const columns: Column<LocationAssignment>[] = [
    { header: "TECHNICIAN", cell: (a) => <span className="font-semibold">{a.technician}</span> },
    { header: "ROLE", cell: (a) => a.role },
    {
      header: "ASSIGNED LOCATION",
      cell: (a) => (
        <span className="flex items-center gap-2">
          <MapPin size={13} className="text-primary" />
          {a.location}
        </span>
      ),
    },
    { header: "WEEK STARTING", cell: () => (data ? fmtShortDate(data.weekStart) : "") },
    { header: "WEEK ENDING", cell: () => (data ? fmtShortDate(data.weekEnd) : "") },
    {
      header: "",
      cell: (a) => (
        <button
          className="text-xs font-semibold text-primary"
          onClick={() => window.alert(`Editing ${a.technician}'s assignment is coming in a later phase.`)}
        >
          Edit
        </button>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        eyebrow="WEEKLY DEPLOYMENT"
        title="Technician locations"
        description="Manage where each technician is assigned for the current week."
      />
      <DataState loading={loading && !data} error={error} onRetry={reload}>
        <div className="mt-6 grid grid-cols-2 gap-3 xl:grid-cols-4">
          {locations.map((location) => (
            <StatCard
              key={location}
              size="compact"
              icon={MapPin}
              label={location}
              value={assignments.filter((a) => a.location === location).length}
              detail="technicians"
            />
          ))}
        </div>
        <DataTableCard
          title="Weekly assignments"
          subtitle={data ? `Week of ${fmtMonthDay(data.weekStart)} – ${fmtMonthDayYear(data.weekEnd)}` : undefined}
          action={
            <button
              className="primary-button"
              onClick={() => window.alert("Assignment editor is coming in a later phase.")}
            >
              <Plus size={14} /> Assign technician
            </button>
          }
          columns={columns}
          rows={assignments}
          getRowKey={(a) => a.technician}
          minWidth={700}
          emptyText="No assignments for this week."
        />
      </DataState>
    </>
  );
}
