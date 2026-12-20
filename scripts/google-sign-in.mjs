/**
 * ONE-TIME Google sign-in for the jobcard email reader.
 *
 * Opens Google in your browser, you sign in as the mailbox the app should read
 * (joshua.kyengo@eezygroup.net) and allow access. The script then:
 *   1. checks it can read that mailbox (read-only) and find the jobcard label,
 *   2. checks it can collect doorbells from the Pub/Sub subscription,
 *   3. prints the lines for YOU to add to .env.local (it never writes the file).
 *
 * Run from the project folder, pointing at the Desktop-app JSON you downloaded
 * from Google Cloud (keep that file OUTSIDE the project):
 *   node scripts/google-sign-in.mjs "C:\Users\JOSHUA\Documents\client_secret_xxx.json"
 *
 * Access asked for: read Gmail (cannot send, change or delete anything) and Pub/Sub.
 */
import crypto from "node:crypto";
import { exec } from "node:child_process";
import fs from "node:fs";
import http from "node:http";

const MAILBOX = "joshua.kyengo@eezygroup.net";
// The Gmail label your jobcard filter applies. Capitals, spaces vs hyphens and a "label:" prefix don't matter.
const LABEL = "jobcard-dispatch";
const TOPIC = "projects/n8n420-492513/topics/scheduling-jobcards";
const SUBSCRIPTION = "projects/n8n420-492513/subscriptions/scheduling-jobcards-sub";
const SCOPES = ["https://www.googleapis.com/auth/gmail.readonly", "https://www.googleapis.com/auth/pubsub"];

let failures = 0;
const check = (name, passed, detail = "") => {
  if (!passed) failures++;
  console.log(`${passed ? "PASS" : "FAIL"} ${name}${!passed && detail ? ` — ${detail}` : ""}`);
};

// --- 1. Read the client file ------------------------------------------------------------
const file = process.argv[2];
if (!file || !fs.existsSync(file)) {
  check("client JSON file found", false, "give the path to the file you downloaded from Google Cloud");
  process.exit(1);
}
let client;
try {
  const json = JSON.parse(fs.readFileSync(file, "utf8"));
  client = json.installed;
  if (!client?.client_id || !client?.client_secret) throw new Error("not a Desktop app client file");
} catch (e) {
  check("client JSON is a Desktop app client", false, e.message);
  process.exit(1);
}
check("client JSON is a Desktop app client", true);

const AUTH_URI = client.auth_uri ?? "https://accounts.google.com/o/oauth2/auth";
const TOKEN_URI = client.token_uri ?? "https://oauth2.googleapis.com/token";
const API = process.env.GOOGLE_API_BASE_FOR_TESTS ?? "https://gmail.googleapis.com";
const PUBSUB = process.env.GOOGLE_PUBSUB_BASE_FOR_TESTS ?? "https://pubsub.googleapis.com";

// --- 2. Sign in through the browser (PKCE + state, answer comes back to this laptop only) ---
const verifier = crypto.randomBytes(48).toString("base64url");
const challenge = crypto.createHash("sha256").update(verifier).digest("base64url");
const state = crypto.randomBytes(16).toString("hex");

const code = await new Promise((resolve, reject) => {
  let redirectUri = ""; // set once the local listener is up (the port is picked by the computer)
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, "http://127.0.0.1");
    if (url.pathname !== "/") return res.writeHead(404).end();
    const finish = (ok, text) => {
      res.writeHead(ok ? 200 : 400, { "Content-Type": "text/html; charset=utf-8" });
      res.end(`<body style="font-family:sans-serif;background:#111827;color:#e5e7eb;padding:40px">${text}</body>`);
      server.close();
    };
    if (url.searchParams.get("state") !== state) {
      finish(false, "Sign-in check failed. Close this tab and run the script again.");
      return reject(new Error("state did not match"));
    }
    if (url.searchParams.get("error")) {
      finish(false, "Access was not allowed. Close this tab.");
      return reject(new Error(url.searchParams.get("error")));
    }
    finish(true, "Signed in. You can close this tab and go back to the terminal.");
    resolve({ code: url.searchParams.get("code"), redirectUri });
  });
  server.listen(0, "127.0.0.1", () => {
    redirectUri = `http://127.0.0.1:${server.address().port}`;
    const params = new URLSearchParams({
      client_id: client.client_id,
      redirect_uri: redirectUri,
      response_type: "code",
      scope: SCOPES.join(" "),
      access_type: "offline", // gives the long-lived key
      prompt: "consent", // makes Google hand out the long-lived key even if you signed in before
      code_challenge: challenge,
      code_challenge_method: "S256",
      state,
      login_hint: MAILBOX,
    });
    const link = `${AUTH_URI}?${params}`;
    console.log(`\nOpening Google sign-in. If no browser opens, copy this link into one:\n\n${link}\n`);
    const opener = process.platform === "win32" ? `start "" "${link}"` : process.platform === "darwin" ? `open "${link}"` : `xdg-open "${link}"`;
    exec(opener, () => {});
  });
  setTimeout(() => reject(new Error("no sign-in within 5 minutes")), 5 * 60_000).unref();
}).catch((e) => {
  check("signed in with Google", false, e.message);
  process.exit(1);
});

// --- 3. Swap the one-time code for the keys ----------------------------------------------
const tokenRes = await fetch(TOKEN_URI, {
  method: "POST",
  headers: { "Content-Type": "application/x-www-form-urlencoded" },
  body: new URLSearchParams({
    code: code.code,
    client_id: client.client_id,
    client_secret: client.client_secret,
    redirect_uri: code.redirectUri,
    grant_type: "authorization_code",
    code_verifier: verifier,
  }),
}).catch((e) => ({ ok: false, statusText: e.message }));
const tokens = tokenRes.ok ? await tokenRes.json() : null;
check("signed in with Google", !!tokens?.access_token, tokenRes.statusText);
check("long-lived key received", !!tokens?.refresh_token, "remove the app at myaccount.google.com/permissions and run again");
if (!tokens?.refresh_token) process.exit(1);

const auth = { Authorization: `Bearer ${tokens.access_token}` };
const get = (url) => fetch(url, { headers: auth }).then(async (r) => ({ ok: r.ok, status: r.status, body: await r.json().catch(() => ({})) })).catch((e) => ({ ok: false, status: e.message, body: {} }));

// --- 4. Prove the access works ------------------------------------------------------------
const profile = await get(`${API}/gmail/v1/users/me/profile`);
check(`reads the mailbox (${profile.body.emailAddress ?? "?"})`, profile.ok, `status ${profile.status}`);
check(`signed in as ${MAILBOX}`, profile.body.emailAddress?.toLowerCase() === MAILBOX, `signed in as ${profile.body.emailAddress}`);

// Gmail shows "Jobcard Dispatch" as label:jobcard-dispatch in search, so compare loosely.
const simplify = (name) => name.toLowerCase().replace(/^label:/, "").replace(/[\s_-]+/g, "-").trim();
const wanted = simplify(LABEL);
const labels = await get(`${API}/gmail/v1/users/me/labels`);
const own = (labels.body.labels ?? []).filter((l) => l.type === "user");
const label =
  own.find((l) => simplify(l.name) === wanted) ?? // exact (loosely)
  own.find((l) => simplify(l.name.split("/").pop()) === wanted); // nested, e.g. "Work/Jobcard Dispatch"
check(`finds the "${LABEL}" label`, !!label, labels.ok ? "label not found (your labels are listed below)" : `status ${labels.status}`);
if (labels.ok && !label) {
  console.log("\n     Your Gmail labels:");
  for (const l of own) console.log(`       - ${l.name}`);
  console.log("     Put the right one in the LABEL line near the top of this script, then run it again.\n");
}
if (label) console.log(`     (matched Gmail label: "${label.name}")`);

const sub = await get(`${PUBSUB}/v1/${SUBSCRIPTION}`);
check("can reach the Pub/Sub subscription", sub.ok, `status ${sub.status}`);
check("subscription is attached to the jobcard topic", sub.body.topic === TOPIC, `topic is ${sub.body.topic}`);

// --- 5. What to put in .env.local --------------------------------------------------------
console.log(failures ? `\n${failures} FAILED — fix those first.` : "\nALL PASSED");
if (failures) process.exit(1);
console.log(`
Add these lines to .env.local yourself (keep them private, never in chat or Git):

GOOGLE_CLIENT_ID=${client.client_id}
GOOGLE_CLIENT_SECRET=${client.client_secret}
GOOGLE_REFRESH_TOKEN=${tokens.refresh_token}
GMAIL_LABEL_ID=${label.id}
GOOGLE_PUBSUB_TOPIC=${TOPIC}
GOOGLE_PUBSUB_SUBSCRIPTION=${SUBSCRIPTION}
`);