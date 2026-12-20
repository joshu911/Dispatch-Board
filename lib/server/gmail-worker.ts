/**
 * SERVER ONLY — keeps jobcard emails flowing from Gmail into the schedule. Started once by
 * instrumentation.ts when the server starts; does nothing if the Google keys aren't in .env.local.
 *
 *   watch     asks Gmail to ring the Pub/Sub doorbell whenever a message gets the jobcard label;
 *             renewed every 24 h (Gmail drops a watch after 7 days)
 *   listen    keeps collecting doorbell notes from the Pub/Sub subscription; each note means
 *             "something changed" → ask Gmail what arrived since the last bookmark
 *   catch-up  every 10 min (and at start) searches subject:"JOBCARD DISPATCH" from the last 2 days,
 *             so an email the doorbell missed, or one the label filter missed, is still picked up
 *   tidy      once a day deletes raw emails older than 30 days (jobcards stay)
 *
 * Every email goes through takeInEmail() (lib/server/email-intake.ts), which never saves the
 * same email twice — so overlapping doorbell + catch-up runs are harmless.
 * Problems are logged with "[email]" and retried; they never stop the web app.
 */
import { alreadySaved, deleteOldEmails, readState, takeInEmail, writeState } from "./email-intake";
import { GMAIL_URL, GoogleError, PUBSUB_URL, google, googleConfig, type GoogleConfig } from "./google";

const CATCH_UP_QUERY = 'subject:"JOBCARD DISPATCH" newer_than:2d';
const CATCH_UP_EVERY_MS = 10 * 60_000;
const RENEW_WATCH_EVERY_MS = 24 * 60 * 60_000;
const KEEP_RAW_EMAILS_DAYS = 30;
const BOOKMARK = "gmail_history_id";

const log = (...parts: unknown[]) => console.log("[email]", ...parts);
const warn = (...parts: unknown[]) => console.warn("[email]", ...parts);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

type GmailPart = { mimeType?: string; body?: { data?: string }; parts?: GmailPart[]; headers?: { name: string; value: string }[] };
type GmailMessage = { id: string; internalDate?: string; payload?: GmailPart };

/** Plain text of an email: the text/plain part, or the HTML part with tags removed. */
function bodyText(part: GmailPart | undefined): string {
  if (!part) return "";
  const decode = (data?: string) => (data ? Buffer.from(data, "base64url").toString("utf8") : "");
  const find = (p: GmailPart, type: string): string | null => {
    if (p.mimeType === type && p.body?.data) return decode(p.body.data);
    for (const child of p.parts ?? []) {
      const found = find(child, type);
      if (found) return found;
    }
    return null;
  };
  const plain = find(part, "text/plain");
  if (plain) return plain;
  const html = find(part, "text/html") ?? decode(part.body?.data);
  return html
    .replace(/<\s*(br|\/p|\/div|\/tr|\/li|\/h\d)\s*\/?>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&quot;/g, '"');
}

class GmailWorker {
  private queue: Promise<unknown> = Promise.resolve();
  private started = false;

  constructor(private config: GoogleConfig) {}

  start() {
    if (this.started) return;
    this.started = true;
    log("starting — watching Gmail label", this.config.labelId);
    void this.boot();
  }

  private async boot() {
    // Set up the watch first (retrying until Google answers), then catch up, then listen.
    for (let wait = 5_000; ; wait = Math.min(wait * 2, 300_000)) {
      try {
        await this.renewWatch();
        break;
      } catch (e) {
        warn("could not set up the Gmail watch:", (e as Error).message, `— retrying in ${wait / 1000}s`);
        await sleep(wait);
      }
    }
    void this.catchUp();
    void this.listen();
    setInterval(() => void this.catchUp(), CATCH_UP_EVERY_MS).unref();
    setInterval(() => void this.renewWatch().catch((e) => warn("watch renewal failed:", e.message)), RENEW_WATCH_EVERY_MS).unref();
    setInterval(() => void this.tidy(), 24 * 60 * 60_000).unref();
    void this.tidy();
  }

  /** Ask Gmail to post to Pub/Sub when a message gets the jobcard label. */
  private async renewWatch() {
    const res = await google<{ historyId: string; expiration: string }>(this.config, `${GMAIL_URL}/watch`, {
      method: "POST",
      body: { topicName: this.config.topic, labelIds: [this.config.labelId], labelFilterBehavior: "include" },
    });
    if (!(await readState(BOOKMARK))) await writeState(BOOKMARK, res.historyId);
    log("Gmail watch active until", new Date(Number(res.expiration)).toISOString());
  }

  /** Keep collecting doorbell notes. Each batch → check Gmail for new messages. */
  private async listen() {
    let wait = 2_000;
    for (;;) {
      try {
        const res = await google<{ receivedMessages?: { ackId: string }[] }>(
          this.config,
          `${PUBSUB_URL}/${this.config.subscription}:pull`,
          { method: "POST", body: { maxMessages: 10 }, signal: AbortSignal.timeout(120_000) },
        );
        const notes = res.receivedMessages ?? [];
        if (notes.length) {
          await google(this.config, `${PUBSUB_URL}/${this.config.subscription}:acknowledge`, {
            method: "POST",
            body: { ackIds: notes.map((n) => n.ackId) },
          });
          await this.enqueue(() => this.checkHistory());
        } else {
          await sleep(1_000); // nothing waiting; don't hammer Pub/Sub
        }
        wait = 2_000;
      } catch (e) {
        warn("doorbell listener problem:", (e as Error).message, `— retrying in ${wait / 1000}s`);
        await sleep(wait);
        wait = Math.min(wait * 2, 60_000);
      }
    }
  }

  /** What arrived since the bookmark? Process each new labelled message, then move the bookmark. */
  private async checkHistory() {
    const start = await readState(BOOKMARK);
    if (!start) return;
    const ids = new Set<string>();
    let latest = start;
    let pageToken: string | undefined;
    try {
      do {
        const params = new URLSearchParams({
          startHistoryId: start,
          historyTypes: "messageAdded",
          labelId: this.config.labelId,
          maxResults: "100",
        });
        if (pageToken) params.set("pageToken", pageToken);
        const page = await google<{
          history?: { messagesAdded?: { message: { id: string } }[] }[];
          historyId?: string;
          nextPageToken?: string;
        }>(this.config, `${GMAIL_URL}/history?${params}`);
        for (const h of page.history ?? []) for (const added of h.messagesAdded ?? []) ids.add(added.message.id);
        if (page.historyId) latest = page.historyId;
        pageToken = page.nextPageToken;
      } while (pageToken);
    } catch (e) {
      if (e instanceof GoogleError && e.status === 404) {
        // Bookmark too old for Gmail to remember: start fresh and let the catch-up search fill any gap.
        const profile = await google<{ historyId: string }>(this.config, `${GMAIL_URL}/profile`);
        await writeState(BOOKMARK, profile.historyId);
        warn("Gmail bookmark was too old — reset; running a catch-up search");
        await this.catchUpNow();
        return;
      }
      throw e;
    }
    for (const id of ids) await this.processMessage(id);
    await writeState(BOOKMARK, latest);
  }

  /** Safety net: search by subject and process anything not saved yet. */
  private catchUp() {
    return this.enqueue(() => this.catchUpNow()).catch((e) => warn("catch-up failed:", e.message));
  }

  private async catchUpNow() {
    const params = new URLSearchParams({ q: CATCH_UP_QUERY, maxResults: "200" });
    const res = await google<{ messages?: { id: string }[] }>(this.config, `${GMAIL_URL}/messages?${params}`);
    const ids = (res.messages ?? []).map((m) => m.id);
    const saved = await alreadySaved(ids);
    const missing = ids.filter((id) => !saved.has(id)).reverse(); // oldest first
    if (missing.length) log(`catch-up found ${missing.length} unprocessed email(s)`);
    for (const id of missing) await this.processMessage(id);
  }

  /** Fetch one message from Gmail and take it in. One bad email never blocks the rest. */
  private async processMessage(id: string) {
    try {
      const msg = await google<GmailMessage>(this.config, `${GMAIL_URL}/messages/${encodeURIComponent(id)}?format=full`);
      const header = (name: string) =>
        msg.payload?.headers?.find((h) => h.name.toLowerCase() === name.toLowerCase())?.value ?? "";
      const result = await takeInEmail({
        messageId: msg.id,
        from: header("From"),
        subject: header("Subject"),
        receivedAt: msg.internalDate ? new Date(Number(msg.internalDate)) : new Date(),
        body: bodyText(msg.payload),
      });
      if (result.outcome === "already-processed" || result.outcome === "ignored") return;
      if (result.outcome === "failed") warn(`could not read "${header("Subject")}": ${result.reason}`);
      else log(`${result.ref} ${result.outcome} — ${result.detail}`);
    } catch (e) {
      warn(`email ${id} not processed:`, (e as Error).message, "(the next catch-up will retry)");
    }
  }

  private async tidy() {
    try {
      const removed = await deleteOldEmails(KEEP_RAW_EMAILS_DAYS);
      if (removed) log(`deleted ${removed} raw email(s) older than ${KEEP_RAW_EMAILS_DAYS} days`);
    } catch (e) {
      warn("tidy-up failed:", (e as Error).message);
    }
  }

  /** One job at a time, so the doorbell and the catch-up never trip over each other. */
  private enqueue<T>(job: () => Promise<T>): Promise<T> {
    const run = this.queue.then(job, job);
    this.queue = run.catch(() => {});
    return run;
  }
}

const globalForWorker = globalThis as unknown as { eezyGmailWorker?: GmailWorker };

/** Starts the email reader once per server. Quietly skips when the Google keys aren't set. */
export function startGmailWorker() {
  if (globalForWorker.eezyGmailWorker) return;
  const config = googleConfig();
  if (!config) {
    log("not started — add the Google keys to .env.local to read jobcard emails");
    return;
  }
  globalForWorker.eezyGmailWorker = new GmailWorker(config);
  globalForWorker.eezyGmailWorker.start();
}
