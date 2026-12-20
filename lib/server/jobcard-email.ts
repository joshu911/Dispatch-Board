/**
 * SERVER ONLY — reads an Eezy Track jobcard email ("JOBCARD DISPATCH JC…" or
 * "RESCHEDULE JOBCARD DISPATCH JC…") and turns it into jobcard fields.
 *
 * It only reads text — no database, no Google — so it is easy to test.
 * The email is a list of "LABEL :value" lines, e.g.
 *     JOBCARD REF :JC201800
 *     SERVICE :Valuation
 *     VALUATION DATE :2026-12-19
 *     VALUATION TIME :1200 - 1300
 * and the technician is named in the greeting: "Good Day Sarah Ouma Ouma,".
 */
import { SERVICE_TYPES, type ServiceType } from "@/lib/dispatch/types";

export type JobcardEmail = {
  kind: "new" | "reschedule";
  ref: string; // "JC201800"
  service: ServiceType;
  date: string | null; // YYYY-MM-DD
  time: string | null; // HH:mm
  duration: number; // minutes
  technicianName: string | null; // name from the greeting, repeated words removed: "Sarah Ouma"
};

export type ReadResult =
  | { ok: true; jobcard: JobcardEmail }
  | { ok: false; notAJobcard: true; reason: string } // replies, forwards, other mail → "ignored"
  | { ok: false; notAJobcard: false; reason: string }; // looks like a jobcard but can't be read → "failed"

const DEFAULT_DURATION = 60;

/** Value of a "LABEL :value" line (case ignored). Lines starting with ">" (quoted replies) never count. */
function field(body: string, label: RegExp): string | null {
  const line = new RegExp(`^[ \\t]*${label.source}[ \\t]*:[ \\t]*(.*)$`, "im").exec(body);
  return line ? line[1].trim() : null;
}

function readService(raw: string | null): ServiceType | null {
  if (!raw) return null;
  const simple = raw.toLowerCase().replace(/[^a-z]/g, "");
  return SERVICE_TYPES.find((s) => s.toLowerCase().replace(/[^a-z]/g, "") === simple) ?? null;
}

const pad = (n: number) => String(n).padStart(2, "0");

/** "1200 - 1300" or "12:00 - 13:00" → start "12:00", 60 minutes. */
function readTime(raw: string | null): { time: string; duration: number } | null {
  const m = raw && /(\d{1,2}):?(\d{2})\s*(?:-|–|to)\s*(\d{1,2}):?(\d{2})/i.exec(raw);
  const single = !m && raw ? /^(\d{1,2}):?(\d{2})$/.exec(raw.trim()) : null;
  if (!m && !single) return null;
  const sh = Number((m ?? single)![1]);
  const sm = Number((m ?? single)![2]);
  if (sh > 23 || sm > 59) return null;
  let duration = DEFAULT_DURATION;
  if (m) {
    const eh = Number(m[3]);
    const em = Number(m[4]);
    const minutes = eh * 60 + em - (sh * 60 + sm);
    if (eh <= 23 && em <= 59 && minutes > 0 && minutes <= 720) duration = minutes;
  }
  return { time: `${pad(sh)}:${pad(sm)}`, duration };
}

/** "Good Day Sarah Ouma Ouma," → "Sarah Ouma". */
function readGreetingName(body: string): string | null {
  const m = /^[ \t]*(?:good[ \t]+(?:day|morning|afternoon|evening)|dear|hello|hi)[ \t,]+([^\n,]+)/im.exec(body);
  if (!m) return null;
  const words = m[1].trim().split(/\s+/).filter(Boolean);
  const unique = words.filter((w, i) => i === 0 || w.toLowerCase() !== words[i - 1].toLowerCase());
  return unique.length ? unique.join(" ") : null;
}

export function readJobcardEmail(subject: string, body: string): ReadResult {
  if (/^\s*(re|fw|fwd)\s*:/i.test(subject)) return { ok: false, notAJobcard: true, reason: "reply or forward" };

  const refRaw = field(body, /JOBCARD[ \t]+REF/);
  if (!refRaw) return { ok: false, notAJobcard: true, reason: "no JOBCARD REF line" };
  const ref = /JC\d+/i.exec(refRaw)?.[0].toUpperCase();
  if (!ref) return { ok: false, notAJobcard: false, reason: `jobcard reference "${refRaw}" is not like JC123456` };

  const serviceRaw = field(body, /SERVICE/);
  const service = readService(serviceRaw);
  if (!service) return { ok: false, notAJobcard: false, reason: `unknown service "${serviceRaw ?? ""}"` };

  // The date and time labels follow the service ("VALUATION DATE", "INSTALLATION TIME", …).
  const dateRaw = field(body, /[A-Z][A-Z \t-]*DATE/);
  const date = dateRaw && /^\d{4}-\d{2}-\d{2}/.test(dateRaw) ? dateRaw.slice(0, 10) : null;
  if (date && Number.isNaN(Date.parse(`${date}T00:00:00Z`)))
    return { ok: false, notAJobcard: false, reason: `date "${dateRaw}" is not a real date` };
  const slot = readTime(field(body, /[A-Z][A-Z \t-]*TIME/));

  return {
    ok: true,
    jobcard: {
      kind: /reschedule/i.test(subject) ? "reschedule" : "new",
      ref,
      service,
      date,
      time: slot?.time ?? null,
      duration: slot?.duration ?? DEFAULT_DURATION,
      technicianName: readGreetingName(body),
    },
  };
}

/** Lower-case words of a name, punctuation removed. */
const wordsOf = (name: string) =>
  name
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\s'-]/gu, " ")
    .split(/\s+/)
    .filter(Boolean);

/**
 * Finds the technician named in the greeting. A technician matches when EVERY word of their
 * name is in the greeting (any order): "Joseph Musee" matches "Joseph Kitheka Musee".
 * Exactly one match → that technician. None or several → null (the job goes to Needs review).
 */
export function matchTechnician<T extends { id: string; name: string }>(greetingName: string | null, technicians: T[]) {
  if (!greetingName) return null;
  const greeting = new Set(wordsOf(greetingName));
  const matches = technicians.filter((t) => {
    const name = wordsOf(t.name);
    return name.length > 0 && name.every((w) => greeting.has(w));
  });
  return matches.length === 1 ? matches[0] : null;
}
