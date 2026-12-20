/**
 * Runs once when the Next.js server starts (next dev / next start).
 * Starts the jobcard email reader (lib/server/gmail-worker.ts) in the Node.js runtime only.
 * It runs in the background, so the server doesn't wait for Google before serving pages.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { startGmailWorker } = await import("./lib/server/gmail-worker");
    startGmailWorker();
  }
}
