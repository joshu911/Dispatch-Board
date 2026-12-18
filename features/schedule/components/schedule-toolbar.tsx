import { Filter, Search } from "lucide-react";
import { SERVICE_TYPES } from "@/lib/dispatch/types";
import { ALL_JOB_TYPES, ALL_LOCATIONS } from "../schedule.config";

type Props = {
  search: string;
  onSearch: (value: string) => void;
  locations: string[];
  locationFilter: string;
  onLocationFilter: (value: string) => void;
  typeFilter: string;
  onTypeFilter: (value: string) => void;
  weekView: boolean;
  onWeekView: (value: boolean) => void;
};

/** Search box, filters and the Day/Week toggle above the grid. */
export function ScheduleToolbar(p: Props) {
  return (
    <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-2">
        <div className="relative">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <input
            value={p.search}
            onChange={(e) => p.onSearch(e.target.value)}
            placeholder="Search technicians"
            className="control-input search-input w-[205px]"
            aria-label="Search technicians"
          />
        </div>
        <select
          value={p.locationFilter}
          onChange={(e) => p.onLocationFilter(e.target.value)}
          className="control-input"
          aria-label="Filter location"
        >
          <option>{ALL_LOCATIONS}</option>
          {p.locations.map((l) => (
            <option key={l}>{l}</option>
          ))}
        </select>
        <select
          value={p.typeFilter}
          onChange={(e) => p.onTypeFilter(e.target.value)}
          className="control-input"
          aria-label="Filter job type"
        >
          <option>{ALL_JOB_TYPES}</option>
          {SERVICE_TYPES.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
        <span className="ml-1 hidden items-center gap-1.5 text-[11px] text-muted-foreground lg:flex">
          <Filter size={13} /> Filters
        </span>
      </div>
      <div className="flex rounded-lg border border-border bg-card p-1">
        <button onClick={() => p.onWeekView(false)} className={`view-toggle ${!p.weekView ? "view-selected" : ""}`}>
          Day view
        </button>
        <button onClick={() => p.onWeekView(true)} className={`view-toggle ${p.weekView ? "view-selected" : ""}`}>
          Week view
        </button>
      </div>
    </div>
  );
}
