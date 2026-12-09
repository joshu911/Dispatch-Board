"use client";

import { ArrowDownToLine, FileSpreadsheet } from "lucide-react";
import { useState } from "react";
import { DataState, PageHeader, useToast } from "@/components/shared";
import { addDays } from "@/lib/date";
import { useDispatchData } from "@/lib/dispatch/dispatch-provider";
import { csvFileName, DEFAULT_RANGE_DAYS, INCLUDED_ITEMS } from "./export.config";
import { buildScheduleCsv, downloadCsv, jobsInRange } from "./export.helpers";

export function ExportPage() {
  const { jobs, technicians, today, loading, error, reload } = useDispatchData();
  const { showToast } = useToast();

  // null = "not touched yet" → falls back to the default range around today
  const [fromInput, setFromInput] = useState<string | null>(null);
  const [toInput, setToInput] = useState<string | null>(null);
  const from = fromInput ?? today;
  const to = toInput ?? addDays(today, DEFAULT_RANGE_DAYS);

  const selected = jobsInRange(jobs, from, to);
  const invalid = !from || !to || from > to;

  const handleDownload = () => {
    downloadCsv(csvFileName(from, to), buildScheduleCsv(selected, technicians));
    showToast("Schedule export downloaded");
  };

  return (
    <div className="max-w-[900px]">
      <PageHeader
        eyebrow="REPORTS & DOWNLOADS"
        title="Export schedules"
        description="Download a clean schedule report for your selected date range."
      />
      <DataState loading={loading} error={error} onRetry={reload}>
        <div className="mt-6 rounded-xl border border-border bg-card p-6">
          <div className="flex items-center gap-3">
            <span className="summary-icon">
              <FileSpreadsheet size={18} />
            </span>
            <div>
              <h2 className="text-sm font-semibold">Schedule export</h2>
              <p className="mt-1 text-xs text-muted-foreground">Choose the period you want to include in your report.</p>
            </div>
          </div>
          <div className="mt-7 grid gap-4 sm:grid-cols-2">
            <label className="text-xs font-medium">
              From date
              <input
                type="date"
                value={from}
                onChange={(e) => setFromInput(e.target.value)}
                className="control-input mt-2 w-full"
              />
            </label>
            <label className="text-xs font-medium">
              To date
              <input
                type="date"
                value={to}
                onChange={(e) => setToInput(e.target.value)}
                className="control-input mt-2 w-full"
              />
            </label>
          </div>
          <div className="mt-6 rounded-lg bg-slate-50 p-4">
            <div className="text-xs font-semibold">Included in your export</div>
            <div className="mt-3 grid gap-2 text-[11px] text-muted-foreground sm:grid-cols-2">
              {INCLUDED_ITEMS.map((item) => (
                <span key={item}>• {item}</span>
              ))}
            </div>
          </div>
          <button onClick={handleDownload} disabled={invalid} className="primary-button mt-6">
            <ArrowDownToLine size={15} /> Download Excel-compatible CSV
          </button>
          <p className="mt-3 text-[10px] text-muted-foreground">
            Includes {selected.length} jobcards in the selected range.
          </p>
        </div>
      </DataState>
    </div>
  );
}
