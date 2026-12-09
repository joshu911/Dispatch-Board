"use client";

import { useMemo, useState } from "react";
import { useDispatchData } from "@/lib/dispatch/dispatch-provider";
import { ALL_JOB_TYPES, ALL_LOCATIONS } from "./schedule.config";

/**
 * Everything the Schedule page remembers about how you're LOOKING at the data
 * (search, filters, view mode, which jobcard is open). The data itself is in useDispatchData().
 */
export function useScheduleView() {
  const { technicians, jobs } = useDispatchData();

  const [search, setSearch] = useState("");
  const [locationFilter, setLocationFilter] = useState(ALL_LOCATIONS);
  const [typeFilter, setTypeFilter] = useState(ALL_JOB_TYPES);
  const [weekView, setWeekView] = useState(false);
  const [doubleBookedOpen, setDoubleBookedOpen] = useState(true);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const locations = useMemo(() => Array.from(new Set(technicians.map((t) => t.location))), [technicians]);

  const visibleTechs = useMemo(
    () =>
      technicians.filter(
        (t) =>
          (locationFilter === ALL_LOCATIONS || t.location === locationFilter) &&
          t.name.toLowerCase().includes(search.toLowerCase()),
      ),
    [technicians, locationFilter, search],
  );

  // Looked up by id so the open drawer always shows the latest version of the jobcard.
  const selectedJob = useMemo(() => jobs.find((j) => j.id === selectedId) ?? null, [jobs, selectedId]);

  return {
    search,
    setSearch,
    locationFilter,
    setLocationFilter,
    typeFilter,
    setTypeFilter,
    weekView,
    setWeekView,
    doubleBookedOpen,
    toggleDoubleBooked: () => setDoubleBookedOpen((open) => !open),
    selectedJob,
    openJob: (id: string) => setSelectedId(id),
    closeJob: () => setSelectedId(null),
    locations,
    visibleTechs,
  };
}
