"use client";

/**
 * Shared dispatch state — the data that MORE THAN ONE page needs:
 *   • technicians + the jobs of the week being viewed (Monday–Sunday around the selected date),
 *     plus every Pending jobcard that has no date yet
 *   • the selected working date (drives the sidebar badge, header alerts and the schedule page)
 *   • the live connection: every change saved anywhere (another dispatcher, n8n reading an
 *     email) is merged in as it happens — no refresh needed
 *
 * Because it is mounted in app/dispatch/layout.tsx it survives page navigation.
 * Page-only data (leave records, location assignments) is NOT here — it lives in that page's
 * folder; those pages watch `leaveVersion` / `live` to know when to reload.
 */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { useToast } from "@/components/shared/toast";
import { ApiError } from "@/lib/api/client";
import { addDays, localToday, weekEnd, weekStart } from "@/lib/date";
import { getJobs, saveJob } from "./job.service";
import { getTechnicians } from "./technician.service";
import type { Job, JobChanges, LiveEvent, Technician } from "./types";
import { useLiveUpdates, type LiveStatus } from "./use-live-updates";

type DispatchContextValue = {
  technicians: Technician[];
  jobs: Job[];
  loading: boolean;
  error: string | null;
  reload: () => void;

  today: string; // "" until the page has loaded in the browser
  selectedDate: string;
  setSelectedDate: (date: string) => void;
  shiftDate: (days: number) => void;
  goToToday: () => void;

  /** Jobs on the selected date (all statuses). */
  dayJobs: Job[];
  /** Jobs on the selected date that are on the board (not Pending / Cancelled). */
  assignedJobs: Job[];
  /** Jobcards waiting for a dispatcher: Pending on the selected date, or Pending with no date yet. */
  pendingJobs: Job[];

  /**
   * Saves changes. `baseVersion` = the version the dispatcher started editing from (defaults to the
   * one on screen). Resolves true when saved; false if refused (the screen then shows the latest copy).
   */
  updateJob: (id: string, changes: JobChanges, baseVersion?: number) => Promise<boolean>;

  /** Live connection state and when we last heard news. */
  live: { status: LiveStatus; lastUpdate: Date | null };
  /** Goes up whenever leave records change, so leave counts/pages know to reload. */
  leaveVersion: number;
};

const DispatchContext = createContext<DispatchContextValue | null>(null);

const COULD_NOT_LOAD = "Couldn't load the schedule. Check the database connection and try again.";

/** One shared empty list, so pages watching `technicians` don't reload on every render while loading. */
const NO_TECHNICIANS: Technician[] = [];

export function DispatchProvider({ children }: { children: ReactNode }) {
  const { showToast } = useToast();

  const [today, setToday] = useState("");
  const [selectedDate, setSelectedDate] = useState("");

  const [technicians, setTechnicians] = useState<Technician[] | null>(null);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [loadedWeek, setLoadedWeek] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [techsKey, setTechsKey] = useState(0);
  const [jobsKey, setJobsKey] = useState(0);
  const [leaveVersion, setLeaveVersion] = useState(0);

  // "Today" is the browser's date, set after the page loads (so server and browser HTML match).
  useEffect(() => {
    const now = localToday();
    setToday(now);
    setSelectedDate(now);
  }, []);

  const from = selectedDate ? weekStart(selectedDate) : "";
  const to = selectedDate ? weekEnd(selectedDate) : "";
  const week = from ? `${from}|${to}` : "";
  const weekRef = useRef({ from, to });
  weekRef.current = { from, to };

  // Technicians: on start and whenever they change.
  useEffect(() => {
    let cancelled = false;
    getTechnicians()
      .then((list) => {
        if (!cancelled) setTechnicians(list);
      })
      .catch(() => {
        if (!cancelled) setError(COULD_NOT_LOAD);
      });
    return () => {
      cancelled = true;
    };
  }, [techsKey]);

  // Jobs of the week being viewed: on start, when moving to another week, and on reload.
  useEffect(() => {
    if (!week) return;
    let cancelled = false;
    getJobs(from, to, { undated: true })
      .then((list) => {
        if (cancelled) return;
        setJobs(list);
        setLoadedWeek(week);
        setError(null);
      })
      .catch(() => {
        if (!cancelled) setError(COULD_NOT_LOAD);
      });
    return () => {
      cancelled = true;
    };
  }, [week, from, to, jobsKey]);

  const reloadJobs = useCallback(() => setJobsKey((k) => k + 1), []);
  const reload = useCallback(() => {
    setError(null);
    setTechsKey((k) => k + 1);
    setJobsKey((k) => k + 1);
    setLeaveVersion((v) => v + 1);
  }, []);

  // ---- Live changes ----------------------------------------------------------------------
  const handleLiveEvent = useCallback(
    (event: LiveEvent) => {
      if (event.kind === "reload") {
        if (event.table === "technician_leave") {
          setLeaveVersion((v) => v + 1);
        } else if (event.table === "jobcards") {
          reloadJobs();
        } else {
          // technicians, locations or everything: names/locations shown on jobs may have changed too
          reload();
        }
        return;
      }
      if (event.kind !== "jobcard") return;

      const { from: weekFrom, to: weekTo } = weekRef.current;
      const belongsHere = (job: Job) =>
        job.date ? job.date >= weekFrom && job.date <= weekTo : job.status === "Pending";

      setJobs((prev) => {
        const index = prev.findIndex((j) => j.id === event.id);
        const incoming = event.job;
        if (!incoming || !belongsHere(incoming)) {
          return index < 0 ? prev : prev.filter((j) => j.id !== event.id);
        }
        if (index < 0) return [...prev, incoming];
        if (prev[index].version > incoming.version) return prev; // older news than what we have
        const next = prev.slice();
        next[index] = incoming;
        return next;
      });
    },
    [reload, reloadJobs],
  );

  const live = useLiveUpdates(handleLiveEvent, reload);

  // ---- Date navigation -------------------------------------------------------------------
  const shiftDate = useCallback((days: number) => setSelectedDate((d) => (d ? addDays(d, days) : d)), []);
  const goToToday = useCallback(() => setSelectedDate(today), [today]);

  // ---- Saving ----------------------------------------------------------------------------
  const jobsRef = useRef(jobs);
  jobsRef.current = jobs;
  const techsRef = useRef(technicians);
  techsRef.current = technicians;

  const replaceJob = (job: Job) =>
    setJobs((prev) => prev.map((j) => (j.id === job.id && j.version <= job.version ? job : j)));

  const updateJob = useCallback(
    async (id: string, changes: JobChanges, baseVersion?: number) => {
      const before = jobsRef.current.find((j) => j.id === id);
      if (!before) return false;
      const version = baseVersion ?? before.version;

      // Show the change straight away; the server's answer replaces it a moment later.
      const optimistic: Job = { ...before, ...changes };
      if ("technicianId" in changes) {
        optimistic.technician = techsRef.current?.find((t) => t.id === changes.technicianId)?.name ?? "";
      }
      setJobs((prev) => prev.map((j) => (j.id === id ? optimistic : j)));

      try {
        replaceJob(await saveJob(id, version, changes));
        return true;
      } catch (e) {
        const latest = e instanceof ApiError ? (e.body as { job?: Job } | null)?.job : undefined;
        if (e instanceof ApiError && e.status === 409 && latest) {
          setJobs((prev) => prev.map((j) => (j.id === id ? latest : j)));
          showToast(`${before.ref} was just changed by someone else. Showing the latest — check it and try again.`);
        } else {
          setJobs((prev) => prev.map((j) => (j.id === id ? before : j)));
          const reason = e instanceof ApiError && e.status === 400 ? e.message : "Check the connection and try again.";
          showToast(`Couldn't save ${before.ref}. ${reason}`);
        }
        return false;
      }
    },
    [showToast],
  );

  // ---- Views of the data -------------------------------------------------------------------
  const dayJobs = useMemo(() => jobs.filter((j) => j.date === selectedDate), [jobs, selectedDate]);
  const assignedJobs = useMemo(
    () => dayJobs.filter((j) => j.status !== "Pending" && j.status !== "Cancelled"),
    [dayJobs],
  );
  const pendingJobs = useMemo(
    () => jobs.filter((j) => j.status === "Pending" && (j.date === selectedDate || j.date === null)),
    [jobs, selectedDate],
  );

  const loading = !error && (!selectedDate || technicians === null || loadedWeek !== week);

  const value = useMemo<DispatchContextValue>(
    () => ({
      technicians: technicians ?? NO_TECHNICIANS,
      jobs,
      loading,
      error,
      reload,
      today,
      selectedDate,
      setSelectedDate,
      shiftDate,
      goToToday,
      dayJobs,
      assignedJobs,
      pendingJobs,
      updateJob,
      live,
      leaveVersion,
    }),
    [
      technicians,
      jobs,
      loading,
      error,
      reload,
      today,
      selectedDate,
      shiftDate,
      goToToday,
      dayJobs,
      assignedJobs,
      pendingJobs,
      updateJob,
      live,
      leaveVersion,
    ],
  );

  return <DispatchContext.Provider value={value}>{children}</DispatchContext.Provider>;
}

export function useDispatchData() {
  const ctx = useContext(DispatchContext);
  if (!ctx) throw new Error("useDispatchData must be used inside <DispatchProvider>");
  return ctx;
}
