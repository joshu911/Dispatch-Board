/**
 * GET /api/live — the live connection each open browser keeps (Server-Sent Events).
 *
 * Sends one "change" event per database change (see lib/server/live.ts for the shapes),
 * plus a quiet ping every 25s so proxies and routers don't cut an idle connection.
 * The browser's EventSource reconnects by itself if this connection drops ("retry: 3000").
 * Needs a normal always-on Node server (next dev / next start), not serverless hosting.
 */
import { blockedUntilSignIn } from "@/lib/server/http";
import { liveHub, type LiveEvent } from "@/lib/server/live";

export async function GET(request: Request) {
  const blocked = blockedUntilSignIn();
  if (blocked) return blocked;

  const encoder = new TextEncoder();
  let stop = () => {};

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      let closed = false;
      const write = (text: string) => {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(text));
        } catch {
          stop();
        }
      };
      const send = (event: LiveEvent) => write(`event: change\ndata: ${JSON.stringify(event)}\n\n`);

      write("retry: 3000\n\n");
      const unsubscribe = liveHub().subscribe(send);
      const ping = setInterval(() => write(": ping\n\n"), 25_000);

      stop = () => {
        if (closed) return;
        closed = true;
        clearInterval(ping);
        unsubscribe();
        try {
          controller.close();
        } catch {
          // already closed by the browser
        }
      };
      request.signal.addEventListener("abort", () => stop());
    },
    cancel() {
      stop();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no", // tells nginx (on your server) not to hold events back
    },
  });
}
