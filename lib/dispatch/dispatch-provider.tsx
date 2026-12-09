"use client";

/**
 * Shared dispatch state — the data that MORE THAN ONE page needs:
 *   • technicians + jobs (loaded through the services, so mock/backend is decided there)
 *   • the selected working date (drives the sidebar badge, header bell and the schedule page)
 *
 * Because it is mounted in app/dispatch/layout.tsx it survives page navigation:
 * edit a jobcard on Schedule, open Export, and the edit is still there.
 *
 * Page-only data (leave records, location assignments) is NOT here — it lives in that page's folder.
 */
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useToast } from "@/components/shared/toast";
import { USE_MOCK_DATA } from "@/lib/api/config";
import { addDays, localToday } from "@/lib/date";
import { getJobs, updateJob as updateJobRequest } from "./job.service";
import { MOCK_TODAY } from "./mock-data";
import { getTechnicians } from "./technician.service";
import type { Job, Technician } from "./types";

type DispatchContextValue = {
  technicians: Technician[];
  jobs: Job[];
  loading: boolean;
  error: string | null;
  reload: () => void;

  today: string;
  selectedDate: string;
  setSelectedDate: (date: string) => void;
  shiftDate: (days: number) => void;
  goToToday: () => void;

  /** Jobs on the selected date (all statuses). */
  dayJobs: Job[];
  /** Jobs on the selected date that are actually assigned (not Pending / Cancelled). */
  assignedJobs: Job[];
  /** Jobs on the selected date waiting for review (double-booked / incoming). */
  pendingJobs: Job[];

  /** Optimistic update. Resolves true when saved, false if the save failed (change is rolled back). */
  updateJob: (id: string, patch: Partial<Job>) => Promise<boolean>;
};

const DispatchContext = createContext<DispatchContextValue | null>(null);

export function DispatchProvider({ children }: { children: ReactNode }) {
  const { showToast } = useToast();

  const [technicians, setTechnicians] = useState<Technician[]>([]);
  const [jobs, setJobs] = useState<Job[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const [today, setToday] = useState(MOCK_TODAY);
  const [selectedDate, setSelectedDate] = useState(MOCK_TODAY);

  // With a real backend "today" is the browser's date (set after mount so server and client HTML match).
  useEffect(() => {
    if (USE_MOCK_DATA) return;
    const real = localToday();
    setToday(real);
    setSelectedDate(real);
  }, []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    Promise.all([getTechnicians(), getJobs()])
      .then(([loadedTechs, loadedJobs]) => {
        if (cancelled) return;
        setTechnicians(loadedTechs);
        setJobs(loadedJobs);
        setError(null);
      })
      .catch(() => {
        if (!cancelled) setError("Couldn't load the schedule. Check the backend connection and try again.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  const reload = useCallback(() => setReloadKey((k) => k + 1), []);
  const shiftDate = useCallback((days: number) => setSelectedDate((d) => addDays(d, days)), []);
  const goToToday = useCallback(() => setSelectedDate(today), [today]);

  const jobsRef = useRef(jobs);
  jobsRef.current = jobs;

  const updateJob = useCallback(
    async (id: string, patch: Partial<Job>) => {
      const previous = jobsRef.current.find((j) => j.id === id);
      if (!previous) return false;
      setJobs((prev) => prev.map((j) => (j.id === id ? { ...j, ...patch } : j)));
      try {
        await updateJobRequest(id, patch);
        return true;
      } catch {
        setJobs((prev) => prev.map((j) => (j.id === id ? previous : j)));
        showToast(`Couldn't save changes to ${id}`);
        return false;
      }
    },
    [showToast],
  );

  const dayJobs = useMemo(() => jobs.filter((j) => j.date === selectedDate), [jobs, selectedDate]);
  const assignedJobs = useMemo(
    () => dayJobs.filter((j) => j.status !== "Pending" && j.status !== "Cancelled"),
    [dayJobs],
  );
  const pendingJobs = useMemo(() => dayJobs.filter((j) => j.status === "Pending"), [dayJobs]);

  const value = useMemo<DispatchContextValue>(
    () => ({
      technicians,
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
    ],
  );

  return <DispatchContext.Provider value={value}>{children}</DispatchContext.Provider>;
}

export function useDispatchData() {
  const ctx = useContext(DispatchContext);
  if (!ctx) throw new Error("useDispatchData must be used inside <DispatchProvider>");
  return ctx;
}
