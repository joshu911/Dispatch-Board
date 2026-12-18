/**
 * SERVER ONLY — the real-time event handler.
 *
 * Keeps ONE database connection that LISTENs on the "eezy_changes" channel. The database
 * sends a tiny message there after every saved change ({"table","op","id"} — see
 * notify_change() in db/schema.sql). This hub turns each message into an event and hands
 * it to every open browser connection (app/api/live/route.ts sends them as Server-Sent Events).
 *
 *   jobcards change   → { kind: "jobcard", op, id, job }   (the full, fresh jobcard)
 *   other tables      → { kind: "reload", table }          (browser reloads that data)
 *   link to DB lost/back → { kind: "status", live }        (browser shows Reconnecting… / Live)
 *
 * If the database link drops it reconnects by itself (1s, 2s, 4s … up to 30s) and then
 * tells browsers to reload everything, because changes made meanwhile were not announced.
 * One hub per server process; it survives hot reloads in dev.
 */
import { Client } from "pg";
import type { LiveEvent } from "@/lib/dispatch/types";
import { dbConfig } from "./db";
import { getJob } from "./queries";

export type { LiveEvent };

type Listener = (event: LiveEvent) => void;

const CHANNEL = "eezy_changes";

class LiveHub {
  private listeners = new Set<Listener>();
  private client: Client | null = null;
  private connecting = false;
  private retryMs = 1000;
  private wasEverLive = false;
  live = false;

  subscribe(listener: Listener): () => void {
    this.listeners.add(listener);
    listener({ kind: "status", live: this.live });
    void this.connect();
    return () => {
      this.listeners.delete(listener);
    };
  }

  private broadcast(event: LiveEvent) {
    for (const listener of this.listeners) {
      try {
        listener(event);
      } catch (e) {
        console.error("[live] listener failed:", e instanceof Error ? e.message : e);
      }
    }
  }

  private setLive(live: boolean) {
    if (this.live === live) return;
    this.live = live;
    this.broadcast({ kind: "status", live });
  }

  private async connect() {
    if (this.client || this.connecting) return;
    this.connecting = true;
    const client = new Client(dbConfig());
    try {
      client.on("notification", (msg) => void this.handle(msg.payload));
      client.on("error", (e) => {
        console.error("[live] database link error:", e.message);
        this.dropped(client);
      });
      client.on("end", () => this.dropped(client));
      await client.connect();
      await client.query(`listen ${CHANNEL}`);
      this.client = client;
      this.retryMs = 1000;
      this.setLive(true);
      // Changes made while we were disconnected were never announced: everyone reloads.
      if (this.wasEverLive) this.broadcast({ kind: "reload", table: "*" });
      this.wasEverLive = true;
    } catch (e) {
      console.error("[live] could not connect:", e instanceof Error ? e.message : e);
      client.end().catch(() => {});
      this.scheduleRetry();
    } finally {
      this.connecting = false;
    }
  }

  private dropped(client: Client) {
    if (this.client !== client) return;
    this.client = null;
    client.end().catch(() => {});
    this.setLive(false);
    this.scheduleRetry();
  }

  private scheduleRetry() {
    const wait = this.retryMs;
    this.retryMs = Math.min(this.retryMs * 2, 30_000);
    setTimeout(() => void this.connect(), wait);
  }

  private async handle(payload: string | undefined) {
    let message: { table?: string; op?: string; id?: string };
    try {
      message = JSON.parse(payload ?? "");
    } catch {
      return;
    }
    const { table, op, id } = message;
    if (!table || !op || !id) return;

    if (table !== "jobcards") {
      this.broadcast({ kind: "reload", table });
      return;
    }
    const jobOp = op as "INSERT" | "UPDATE" | "DELETE";
    try {
      const job = jobOp === "DELETE" ? null : await getJob(id);
      this.broadcast({ kind: "jobcard", op: job ? jobOp : "DELETE", id, job });
    } catch (e) {
      console.error("[live] could not load jobcard:", e instanceof Error ? e.message : e);
      this.broadcast({ kind: "reload", table: "jobcards" });
    }
  }
}

const globalForLive = globalThis as unknown as { eezyLiveHub?: LiveHub };

export function liveHub(): LiveHub {
  if (!globalForLive.eezyLiveHub) globalForLive.eezyLiveHub = new LiveHub();
  return globalForLive.eezyLiveHub;
}
