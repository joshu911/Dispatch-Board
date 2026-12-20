/**
 * SERVER ONLY — talking to Google (Gmail + Pub/Sub) with the key from scripts/google-sign-in.mjs.
 *
 * The long-lived key (GOOGLE_REFRESH_TOKEN) is swapped for a short-lived access pass, which is
 * kept and reused until a minute before it expires. Access is read-only for Gmail.
 *
 * Needs in .env.local: GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GOOGLE_REFRESH_TOKEN,
 * GMAIL_LABEL_ID, GOOGLE_PUBSUB_TOPIC, GOOGLE_PUBSUB_SUBSCRIPTION.
 */

const BASE = process.env.GOOGLE_API_BASE_FOR_TESTS; // only set by the test kit; never in .env.local
export const OAUTH_URL = BASE ? `${BASE}/token` : "https://oauth2.googleapis.com/token";
export const GMAIL_URL = `${BASE ?? "https://gmail.googleapis.com"}/gmail/v1/users/me`;
export const PUBSUB_URL = `${BASE ?? "https://pubsub.googleapis.com"}/v1`;

export type GoogleConfig = {
  clientId: string;
  clientSecret: string;
  refreshToken: string;
  labelId: string;
  topic: string;
  subscription: string;
};

/** The Google settings, or null when the email reader isn't set up (then it simply doesn't start). */
export function googleConfig(): GoogleConfig | null {
  const e = process.env;
  const config = {
    clientId: e.GOOGLE_CLIENT_ID ?? "",
    clientSecret: e.GOOGLE_CLIENT_SECRET ?? "",
    refreshToken: e.GOOGLE_REFRESH_TOKEN ?? "",
    labelId: e.GMAIL_LABEL_ID ?? "",
    topic: e.GOOGLE_PUBSUB_TOPIC ?? "",
    subscription: e.GOOGLE_PUBSUB_SUBSCRIPTION ?? "",
  };
  return Object.values(config).every(Boolean) ? config : null;
}

/** A Google request failed. `status` is the HTTP code (0 = no answer at all). */
export class GoogleError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

let pass: { token: string; expiresAt: number } | null = null;

async function accessToken(config: GoogleConfig): Promise<string> {
  if (pass && Date.now() < pass.expiresAt - 60_000) return pass.token;
  const res = await fetch(OAUTH_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      client_id: config.clientId,
      client_secret: config.clientSecret,
      refresh_token: config.refreshToken,
      grant_type: "refresh_token",
    }),
  }).catch((e) => {
    throw new GoogleError(0, `could not reach Google: ${e.message}`);
  });
  const body = (await res.json().catch(() => ({}))) as { access_token?: string; expires_in?: number; error?: string };
  if (!res.ok || !body.access_token) {
    throw new GoogleError(
      res.status,
      body.error === "invalid_grant"
        ? "the Google sign-in key is no longer valid — run scripts/google-sign-in.mjs again and update GOOGLE_REFRESH_TOKEN"
        : `Google sign-in failed (${res.status} ${body.error ?? ""})`,
    );
  }
  pass = { token: body.access_token, expiresAt: Date.now() + (body.expires_in ?? 3600) * 1000 };
  return pass.token;
}

/** Calls a Google API and returns the JSON answer. Throws GoogleError on failure. */
export async function google<T>(
  config: GoogleConfig,
  url: string,
  init: { method?: "GET" | "POST"; body?: unknown; signal?: AbortSignal } = {},
): Promise<T> {
  const token = await accessToken(config);
  const res = await fetch(url, {
    method: init.method ?? "GET",
    signal: init.signal,
    headers: { Authorization: `Bearer ${token}`, ...(init.body ? { "Content-Type": "application/json" } : {}) },
    body: init.body ? JSON.stringify(init.body) : undefined,
  }).catch((e) => {
    throw new GoogleError(0, e.name === "AbortError" ? "stopped" : `could not reach Google: ${e.message}`);
  });
  if (res.status === 401) pass = null; // pass was revoked early: get a new one next time
  const body = (await res.json().catch(() => ({}))) as T & { error?: { message?: string } };
  if (!res.ok) throw new GoogleError(res.status, body.error?.message ?? `Google answered ${res.status}`);
  return body;
}
