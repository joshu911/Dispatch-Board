"use client";

/**
 * Keeps the browser's live connection to /api/live open and reports its state.
 *
 *   status "connecting"   → first connection not up yet
 *   status "live"         → connected AND the server's link to the database is up
 *   status "reconnecting" → lost; trying again by itself (EventSource retries every 3s;
 *                           if the server refused outright, we retry every 5s)
 *
 * Every time it comes back to "live" after a drop, `onResync` runs so the page reloads
 * what may have changed while it was offline. `lastUpdate` is when we last heard news.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { API_BASE_URL } from "@/lib/api/config";
import { endpoints } from "@/lib/api/endpoints";
import type { LiveEvent } from "./types";

export type LiveStatus = "connecting" | "live" | "reconnecting";

export function useLiveUpdates(onEvent: (event: LiveEvent) => void, onResync: () => void) {
  const [status, setStatus] = useState<LiveStatus>("connecting");
  const [lastUpdate, setLastUpdate] = useState<Date | null>(null);

  // Always call the latest callbacks without reconnecting when they change.
  const onEventRef = useRef(onEvent);
  const onResyncRef = useRef(onResync);
  onEventRef.current = onEvent;
  onResyncRef.current = onResync;

  useEffect(() => {
    let source: EventSource | null = null;
    let retryTimer: number | undefined;
    let stopped = false;
    let wasLive = false;
    let dbLive = false;

    const goLive = () => {
      setStatus("live");
      setLastUpdate(new Date());
      if (wasLive) onResyncRef.current(); // back after a drop: catch up
      wasLive = true;
    };
    const goDown = () => setStatus(wasLive ? "reconnecting" : "connecting");

    const open = () => {
      if (stopped) return;
      source = new EventSource(`${API_BASE_URL}${endpoints.live}`);

      source.addEventListener("change", (msg) => {
        let event: LiveEvent;
        try {
          event = JSON.parse((msg as MessageEvent<string>).data);
        } catch {
          return;
        }
        if (event.kind === "status") {
          if (event.live && !dbLive) goLive();
          if (!event.live && dbLive) goDown();
          dbLive = event.live;
          return;
        }
        setLastUpdate(new Date());
        onEventRef.current(event);
      });

      source.onerror = () => {
        dbLive = false;
        goDown();
        // CLOSED = the server refused (e.g. not running); EventSource won't retry by itself.
        if (source?.readyState === EventSource.CLOSED) {
          source.close();
          retryTimer = window.setTimeout(open, 5000);
        }
      };
    };

    open();
    return () => {
      stopped = true;
      window.clearTimeout(retryTimer);
      source?.close();
    };
  }, []);

  // Same object until something actually changes, so pages don't redraw for nothing.
  return useMemo(() => ({ status, lastUpdate }), [status, lastUpdate]);
}
