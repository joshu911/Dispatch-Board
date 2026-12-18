"use client";

import { ArrowLeft, ArrowRight, CalendarDays } from "lucide-react";
import { fmtDate } from "@/lib/date";
import { useDispatchData } from "@/lib/dispatch/dispatch-provider";

/** ← Today → and the long date label next to the page title. */
export function DateNavigator() {
  const { selectedDate, shiftDate, goToToday } = useDispatchData();
  return (
    <div className="flex items-center gap-2">
      <button className="date-arrow" aria-label="Previous day" onClick={() => shiftDate(-1)}>
        <ArrowLeft size={16} />
      </button>
      <button className="today-button" onClick={goToToday}>
        Today
      </button>
      <button className="date-arrow" aria-label="Next day" onClick={() => shiftDate(1)}>
        <ArrowRight size={16} />
      </button>
      <div className="ml-2 flex items-center gap-2 rounded-lg border border-border bg-card px-3 py-2 text-sm font-medium">
        <CalendarDays size={15} className="text-primary" />
        {selectedDate ? fmtDate(selectedDate) : "Loading…"}
      </div>
    </div>
  );
}
