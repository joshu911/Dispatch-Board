/**
 * SERVER ONLY — small helpers shared by every route in app/api.
 */

/**
 * Sign-in does not exist yet, so the API must not be reachable on a real server.
 * In production every API route answers 503 until sign-in is added (the next piece).
 * Returns a Response to send back when blocked, or null to carry on.
 */
export function blockedUntilSignIn(): Response | null {
  if (process.env.NODE_ENV === "production") {
    return Response.json({ error: "The API is switched off until sign-in is set up." }, { status: 503 });
  }
  return null;
}

export const badRequest = (message: string) => Response.json({ error: message }, { status: 400 });

/** Logs the real error on the server; the browser only gets a plain message. */
export function serverError(where: string, e: unknown): Response {
  console.error(`[api] ${where}:`, e instanceof Error ? e.message : e);
  return Response.json({ error: "Something went wrong on the server." }, { status: 500 });
}

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const isISODate = (v: unknown): v is string =>
  typeof v === "string" && ISO_DATE.test(v) && !Number.isNaN(Date.parse(`${v}T00:00:00Z`));
export const isTime = (v: unknown): v is string => typeof v === "string" && TIME.test(v);
export const isUuid = (v: unknown): v is string => typeof v === "string" && UUID.test(v);

/** Days between two YYYY-MM-DD dates (to - from). */
export const daysBetween = (from: string, to: string) =>
  Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);

/** Today's date in Nairobi as YYYY-MM-DD (the server may run in another time zone). */
export const nairobiToday = () =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Nairobi" }).format(new Date());
