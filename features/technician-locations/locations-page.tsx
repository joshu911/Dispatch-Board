"use client";

import "./locations.css";
import { MapPin, Plus, Search } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { DataState, DataTableCard, PageHeader, type Column } from "@/components/shared";
import { useToast } from "@/components/shared/toast";
import { fmtShortDate } from "@/lib/date";
import { useDispatchData } from "@/lib/dispatch/dispatch-provider";
import { NO_LOCATION, type Technician } from "@/lib/dispatch/types";
import { useAsync } from "@/lib/use-async";
import { TechnicianFormDrawer } from "./components/technician-form-drawer";
import { getLocations } from "./locations.service";

const ALL_LOCATIONS = "All locations";

export function LocationsPage() {
  // Technicians come from the shared provider, so this table updates live when anyone adds or changes one.
  const { technicians, today, loading, error, reload } = useDispatchData();
  const { showToast } = useToast();
  const locationList = useAsync(getLocations, [technicians]);

  const [query, setQuery] = useState("");
  const [locationFilter, setLocationFilter] = useState(ALL_LOCATIONS);
  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const editing = editingId ? technicians.find((t) => t.id === editingId) : undefined;

  // If someone else deletes the technician while this form is open, close it and say so.
  useEffect(() => {
    if (editingId && !loading && !editing) {
      setEditingId(null);
      showToast("That technician was just deleted by someone else.");
    }
  }, [editingId, editing, loading, showToast]);

  const locationNames = useMemo(() => Array.from(new Set(technicians.map((t) => t.location))), [technicians]);
  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return technicians.filter(
      (t) =>
        (locationFilter === ALL_LOCATIONS || t.location === locationFilter) &&
        (!q || t.name.toLowerCase().includes(q) || t.baseSpot.toLowerCase().includes(q)),
    );
  }, [technicians, query, locationFilter]);

  const columns: Column<Technician>[] = [
    { header: "TECHNICIAN", cell: (t) => <span className="font-semibold">{t.name}</span> },
    { header: "ROLE", cell: (t) => t.role },
    {
      header: "ASSIGNED LOCATION",
      cell: (t) => (
        <span className="flex items-center gap-2">
          <MapPin size={13} className={t.location === NO_LOCATION ? "text-muted-foreground" : "text-primary"} />
          <span>
            {t.location}
            {t.baseSpot && <span className="text-muted-foreground"> · {t.baseSpot}</span>}
          </span>
        </span>
      ),
    },
    { header: "FROM", cell: (t) => fmtShortDate(t.assignedFrom) },
    {
      header: "UNTIL",
      cell: (t) =>
        t.assignedUntil ? (
          <span>
            {fmtShortDate(t.assignedUntil)}
            {today && t.assignedUntil < today && <span className="ended-pill">Ended</span>}
          </span>
        ) : (
          <span className="text-muted-foreground">No end date</span>
        ),
    },
    {
      header: "",
      cell: (t) => (
        <button
          className="text-xs font-semibold text-primary"
          onClick={() => setEditingId(t.id)}
          aria-label={`Edit ${t.name}`}
        >
          Edit
        </button>
      ),
    },
  ];

  const locationCount = locationNames.filter((l) => l !== NO_LOCATION).length;

  return (
    <>
      <PageHeader
        eyebrow="DEPLOYMENT"
        title="Technician locations"
        description="Add technicians and manage where each one is assigned, and for how long."
      />
      <DataState loading={loading} error={error} onRetry={reload}>
        <DataTableCard
          title="Assignments"
          subtitle={`${technicians.length} technicians · ${locationCount} locations`}
          action={
            <div className="flex flex-wrap items-center justify-end gap-2">
              <label className="relative">
                <span className="sr-only">Search technicians</span>
                <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search technicians"
                  className="control-input w-[200px]"
                  style={{ paddingLeft: 34 }}
                />
              </label>
              <select
                value={locationFilter}
                onChange={(e) => setLocationFilter(e.target.value)}
                className="control-input"
                aria-label="Filter by location"
              >
                <option>{ALL_LOCATIONS}</option>
                {locationNames.map((name) => (
                  <option key={name}>{name}</option>
                ))}
              </select>
              <button className="primary-button" onClick={() => setAdding(true)} disabled={!locationList.data}>
                <Plus size={14} /> Add technician
              </button>
            </div>
          }
          columns={columns}
          rows={rows}
          getRowKey={(t) => t.id}
          minWidth={820}
          emptyText={technicians.length ? "No technicians match the search." : "No technicians yet."}
        />
      </DataState>

      {(adding || editing) && (
        <TechnicianFormDrawer
          key={editing?.id ?? "new"}
          technician={editing}
          technicians={technicians}
          locations={locationList.data ?? []}
          today={today}
          onClose={() => {
            setAdding(false);
            setEditingId(null);
          }}
          onAdded={(t) => {
            setAdding(false);
            showToast(`${t.name} added to ${t.location}`);
          }}
          onSaved={(t) => {
            setEditingId(null);
            showToast(`${t.name} updated`);
          }}
          onDeleted={(name, moved) => {
            setEditingId(null);
            showToast(
              moved
                ? `${name} deleted. ${moved} upcoming ${moved === 1 ? "job" : "jobs"} moved to Needs review.`
                : `${name} deleted.`,
            );
          }}
        />
      )}
    </>
  );
}
