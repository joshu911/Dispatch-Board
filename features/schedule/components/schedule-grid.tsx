import { MapPin } from "lucide-react";
import { Fragment } from "react";
import { fmtClock, fmtShortDate } from "@/lib/date";
import type { Job, Technician } from "@/lib/dispatch/types";
import type { LiveStatus } from "@/lib/dispatch/use-live-updates";
import type { GridLeave } from "../schedule.service";
import { ALL_JOB_TYPES, TIME_BUCKETS } from "../schedule.config";
import { bucketIndexFor } from "../schedule.helpers";
import { JobCard } from "./job-card";

type Props = {
  /** Technicians to show (already filtered by search/location). */
  technicians: Technician[];
  /** All locations, used to group rows into bands. */
  locations: string[];
  /** Jobs of the selected day that are assigned (not pending/cancelled). */
  assignedJobs: Job[];
  /** Technicians on approved leave on the selected day → their leave (row shown in red). */
  leaveByTech: Map<string, GridLeave>;
  typeFilter: string;
  onSelectJob: (job: Job) => void;
  /** Live connection state, shown in the footer. */
  live: { status: LiveStatus; lastUpdate: Date | null };
};

/** The big technician × time-slot table. */
export function ScheduleGrid({ technicians, locations, assignedJobs, leaveByTech, typeFilter, onSelectJob, live }: Props) {
  return (
    <section className="schedule-shell min-w-0">
      <div className="schedule-scroll">
        <div className="schedule-grid">
          <div className="schedule-head tech-head">
            <span>TECHNICIAN</span>
            <span className="ml-auto">{technicians.length} TEAM</span>
          </div>
          {TIME_BUCKETS.map((bucket, i) => (
            <div key={bucket.label} className="schedule-head">
              <span>{bucket.label}</span>
              <span className="block text-[10px] font-normal text-muted-foreground">
                {assignedJobs.filter((j) => bucketIndexFor(j.time) === i).length} jobs
              </span>
            </div>
          ))}
          {locations
            .filter((loc) => technicians.some((t) => t.location === loc))
            .map((loc) => (
              <Fragment key={loc}>
                <div className="location-band">
                  <MapPin size={12} />
                  {loc}
                  <span>{technicians.filter((t) => t.location === loc).length} technicians</span>
                </div>
                {technicians
                  .filter((t) => t.location === loc)
                  .map((tech) => {
                    const leave = leaveByTech.get(tech.id);
                    return (
                    <div className={`tech-row ${leave ? "tech-on-leave" : ""}`} key={tech.id}>
                      <div className="tech-cell">
                        <div className={`tech-avatar avatar-${tech.color}`}>{tech.initials}</div>
                        <div className="min-w-0">
                          <div className="truncate text-xs font-semibold">{tech.name}</div>
                          <div className="mt-1 flex items-center gap-1.5 text-[10px] text-muted-foreground">
                            <span>{tech.role}</span>
                            <span className="h-1 w-1 rounded-full bg-slate-300" />
                            <span title={tech.baseSpot ? `${tech.location} · ${tech.baseSpot}` : undefined}>{tech.baseSpot || tech.location}</span>
                          </div>
                          {leave && <span className="tech-leave-pill mt-1.5 inline-block">On leave</span>}
                        </div>
                      </div>
                      {TIME_BUCKETS.map((_, idx) => {
                        const cards = assignedJobs.filter(
                          (j) =>
                            j.technicianId === tech.id &&
                            bucketIndexFor(j.time) === idx &&
                            (typeFilter === ALL_JOB_TYPES || j.service === typeFilter),
                        );
                        return (
                          <div key={idx} className={`job-cell ${leave ? "slot-on-leave" : ""}`}>
                            {cards.length ? (
                              cards.map((j) => <JobCard key={j.id} job={j} onSelect={onSelectJob} />)
                            ) : leave ? (
                              <div className="leave-slot">
                                {idx === 0 ? (
                                  <>
                                    <b>{leave.type}</b>
                                    <span>until {fmtShortDate(leave.end)}</span>
                                  </>
                                ) : (
                                  "On leave"
                                )}
                              </div>
                            ) : (
                              <div className="empty-slot">—</div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                    );
                  })}
              </Fragment>
            ))}
        </div>
      </div>
      <div className="flex items-center justify-between border-t border-border bg-white px-4 py-3 text-[10px] text-muted-foreground">
        <span>
          Showing <b className="text-foreground">{technicians.length}</b> technicians · Sorted by location
        </span>
        <span className="flex items-center gap-1" role="status">
          {live.status === "live" ? (
            <>
              <span className="live-dot" /> Live
              {live.lastUpdate && <> · updated {fmtClock(live.lastUpdate)}</>}
            </>
          ) : (
            <>
              <span className="live-dot dot-warning" />
              {live.status === "connecting" ? "Connecting…" : "Reconnecting… changes will appear once back"}
            </>
          )}
        </span>
      </div>
    </section>
  );
}
