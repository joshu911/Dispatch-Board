/**
 * SERVER ONLY — turns one jobcard email into a jobcard. Doesn't care how the email arrived
 * (Gmail today; n8n or anything else could call `takeInEmail` the same way).
 *
 * In one step, all or nothing:
 *   1. save the raw email in inbound_emails (Gmail's message id makes a second copy impossible)
 *   2. read it (lib/server/jobcard-email.ts); not a jobcard → "ignored", unreadable → "failed"
 *   3. JC ref not seen before → create the jobcard
 *      JC ref already known  → update it if technician/date/time/length/service changed,
 *                              otherwise leave it alone ("unchanged")
 *   4. the database's own check marks clashes and techs on leave; such jobs go to Needs review
 */
import { db } from "./db";
import { matchTechnician, readJobcardEmail } from "./jobcard-email";

export type IncomingEmail = {
  messageId: string; // Gmail's id for the message
  from: string;
  subject: string;
  receivedAt: Date;
  body: string; // plain text
};

export type IntakeOutcome =
  | { outcome: "already-processed" }
  | { outcome: "ignored"; reason: string }
  | { outcome: "failed"; reason: string }
  | { outcome: "created" | "updated" | "unchanged" | "skipped"; ref: string; detail: string };

export async function takeInEmail(email: IncomingEmail): Promise<IntakeOutcome> {
  const client = await db().connect();
  try {
    await client.query("begin");

    const saved = await client.query(
      `insert into public.inbound_emails (message_id, from_address, subject, body_text, received_at)
       values ($1, $2, $3, $4, $5)
       on conflict (message_id) do nothing
       returning id`,
      [email.messageId, email.from.slice(0, 500), email.subject.slice(0, 500), email.body, email.receivedAt],
    );
    if (!saved.rowCount) {
      await client.query("commit");
      return { outcome: "already-processed" };
    }
    const emailId: string = saved.rows[0].id;
    const mark = (status: "parsed" | "ignored" | "failed", note: string | null) =>
      client.query("update public.inbound_emails set parse_status = $2, parse_error = $3 where id = $1", [
        emailId,
        status,
        note,
      ]);

    const read = readJobcardEmail(email.subject, email.body);
    if (!read.ok) {
      await mark(read.notAJobcard ? "ignored" : "failed", read.reason);
      await client.query("commit");
      return read.notAJobcard ? { outcome: "ignored", reason: read.reason } : { outcome: "failed", reason: read.reason };
    }
    const jc = read.jobcard;

    // Two emails for the same jobcard arriving at once take turns here.
    await client.query("select pg_advisory_xact_lock(hashtext('jobcard:' || $1))", [jc.ref]);

    const techs = await client.query("select id, full_name as name from public.technicians where is_active");
    const tech = matchTechnician(jc.technicianName, techs.rows as { id: string; name: string }[]);
    const unmatchedNote =
      !tech && jc.technicianName ? `Technician named in the email: "${jc.technicianName}" (not matched).` : "";

    const existing = await client.query(
      `select id, technician_id, to_char(scheduled_date, 'YYYY-MM-DD') as date,
              to_char(start_time, 'HH24:MI') as time, duration_min, service_type, status, notes
         from public.jobcards where jc_ref = $1 for update`,
      [jc.ref],
    );

    let result: IntakeOutcome;
    if (!existing.rowCount) {
      // ---- New jobcard ----
      const ready = tech && jc.date && jc.time;
      const inserted = await client.query(
        `insert into public.jobcards
           (jc_ref, service_type, technician_id, scheduled_date, start_time, duration_min,
            status, notes, source, email_id, received_at, assigned_at)
         values ($1, $2, $3, $4, $5, $6, $7, $8, 'Email', $9, $10, $11)
         returning status, conflict_type`,
        [
          jc.ref,
          jc.service,
          tech?.id ?? null,
          jc.date,
          jc.time,
          jc.duration,
          ready ? "Scheduled" : "Pending",
          unmatchedNote,
          emailId,
          email.receivedAt,
          tech ? new Date() : null,
        ],
      );
      const row = inserted.rows[0];
      result = {
        outcome: "created",
        ref: jc.ref,
        detail: `${tech?.name ?? "unassigned"}, ${row.status}${row.conflict_type ? ` (${row.conflict_type})` : ""}`,
      };
    } else {
      // ---- Known jobcard: update only what changed ----
      const job = existing.rows[0];
      if (job.status === "Completed") {
        result = { outcome: "skipped", ref: jc.ref, detail: "already completed" };
      } else {
        const sets: string[] = [];
        const values: unknown[] = [job.id];
        const set = (column: string, value: unknown) => {
          values.push(value);
          sets.push(`${column} = $${values.length}`);
        };
        if (jc.service !== job.service_type) set("service_type", jc.service);
        if (jc.date && jc.date !== job.date) set("scheduled_date", jc.date);
        if (jc.time && jc.time !== job.time) set("start_time", jc.time);
        // Only when the email gives a time slot; otherwise keep any length a dispatcher set.
        if (jc.time && jc.duration !== job.duration_min) set("duration_min", jc.duration);
        if (tech && tech.id !== job.technician_id) {
          set("technician_id", tech.id);
          sets.push("assigned_at = now()");
        }

        const techId = tech?.id ?? job.technician_id;
        const date = jc.date ?? job.date;
        const time = jc.time ?? job.time;
        const reopen = ["Pending", "Cancelled"].includes(job.status) && techId && date && time;

        if (!sets.length && !reopen) {
          result = { outcome: "unchanged", ref: jc.ref, detail: "nothing new in this email" };
        } else {
          if (reopen) set("status", "Scheduled");
          set("email_id", emailId);
          if (unmatchedNote && !String(job.notes).includes(unmatchedNote))
            set("notes", [job.notes, unmatchedNote].filter(Boolean).join("\n"));
          await client.query(`update public.jobcards set ${sets.join(", ")} where id = $1`, values);
          // A rescheduled job that now clashes, or lands on a tech's leave, goes to Needs review.
          const after = await client.query(
            `update public.jobcards set status = 'Pending'
              where id = $1 and status = 'Scheduled' and conflict_type is not null
              returning conflict_type`,
            [job.id],
          );
          result = {
            outcome: "updated",
            ref: jc.ref,
            detail: after.rowCount ? `moved to Needs review (${after.rows[0].conflict_type})` : "schedule updated",
          };
        }
      }
    }

    await mark("parsed", null);
    await client.query("commit");
    return result;
  } catch (e) {
    await client.query("rollback").catch(() => {});
    throw e;
  } finally {
    client.release();
  }
}

/** Ids of the given Gmail messages that are already saved (so the catch-up skips them cheaply). */
export async function alreadySaved(messageIds: string[]): Promise<Set<string>> {
  if (!messageIds.length) return new Set();
  const { rows } = await db().query("select message_id from public.inbound_emails where message_id = any($1)", [
    messageIds,
  ]);
  return new Set(rows.map((r) => r.message_id as string));
}

/** Deletes raw emails older than `days` (the jobcards stay; they just lose the link to the email). */
export async function deleteOldEmails(days: number): Promise<number> {
  const { rowCount } = await db().query(
    "delete from public.inbound_emails where received_at < now() - make_interval(days => $1)",
    [days],
  );
  return rowCount ?? 0;
}

/** The app's small notebook (app_state table), e.g. Gmail's "last email I saw" bookmark. */
export async function readState(key: string): Promise<string | null> {
  const { rows } = await db().query("select value from public.app_state where key = $1", [key]);
  return rows[0]?.value ?? null;
}

export async function writeState(key: string, value: string): Promise<void> {
  await db().query(
    `insert into public.app_state (key, value) values ($1, $2)
     on conflict (key) do update set value = excluded.value, updated_at = now()`,
    [key, value],
  );
}
