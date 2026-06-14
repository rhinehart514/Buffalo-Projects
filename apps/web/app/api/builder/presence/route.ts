import { presenceBusEnabled, readAgentWritesSince } from "@/lib/presenceBus";
import { adminAuth } from "@/services/firebaseAdmin";
import { logger } from "@/utils/logger";

/**
 * GET /api/builder/presence  (Server-Sent Events)
 *
 * The open web session subscribes here; we emit one event whenever the
 * builder's record receives an *agent-sourced* write (their own agent / CLI /
 * MCP co-pilot via `workEntryService`). Payload = the touched `projectId` (+
 * minimal entry info) so the workspace can flash that one card.
 *
 * AUTH: native `EventSource` can't set an `Authorization` header, so the client
 * passes its Firebase ID token as `?token=` and we verify it directly. The
 * stream is scoped to the authenticated builder's own mailbox — never anyone
 * else's.
 *
 * TRANSPORT: short-polls the per-builder Upstash mailbox (`presenceBus`) and
 * pushes new events down the SSE channel (Upstash REST has no server-push, so a
 * ~2s poll is the serverless-safe pattern — see `presenceBus.ts`).
 *
 * HONESTY: there is no heartbeat that looks like work. We send SSE comment
 * pings (`:keep-alive`) purely to hold the connection open through proxies —
 * they carry no data and render nothing. A real event is emitted iff a real
 * agent write happened. If the bus is unconfigured, we tell the client once and
 * close, so the UI degrades to "presence off" instead of faking a live link.
 */

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

const POLL_INTERVAL_MS = 2000;
const KEEPALIVE_INTERVAL_MS = 25_000;

async function authBuilderId(request: Request): Promise<string | null> {
  const token = new URL(request.url).searchParams.get("token");
  if (!token) {
    return null;
  }
  try {
    const decoded = await adminAuth.verifyIdToken(token);
    return decoded.uid;
  } catch {
    return null;
  }
}

export async function GET(request: Request) {
  const builderId = await authBuilderId(request);
  if (!builderId) {
    return new Response("Unauthorized", { status: 401 });
  }

  const encoder = new TextEncoder();
  // Start the watermark at connection time: we only push writes that happen
  // AFTER the session opened — presence is "your agent just wrote", not a replay
  // of stale mailbox history.
  let since = Date.now();
  const busOn = presenceBusEnabled();

  const stream = new ReadableStream<Uint8Array>({
    start(controller) {
      let closed = false;
      const timers: ReturnType<typeof setInterval>[] = [];

      const send = (payload: string) => {
        if (closed) {
          return;
        }
        try {
          controller.enqueue(encoder.encode(payload));
        } catch {
          cleanup();
        }
      };

      const cleanup = () => {
        if (closed) {
          return;
        }
        closed = true;
        for (const t of timers) {
          clearInterval(t);
        }
        try {
          controller.close();
        } catch {
          /* already closed */
        }
      };

      // Tell the client the channel is live (or honestly off). `busOn:false`
      // lets the UI show nothing rather than a fake-connected presence.
      send(`event: ready\ndata: ${JSON.stringify({ busOn })}\n\n`);

      if (!busOn) {
        // No bus → presence is honestly unavailable. Close instead of holding a
        // connection that can never deliver a real event.
        cleanup();
        return;
      }

      const poll = async () => {
        if (closed) {
          return;
        }
        try {
          const events = await readAgentWritesSince(builderId, since);
          for (const ev of events) {
            since = Math.max(since, ev.at);
            send(`event: agent-write\ndata: ${JSON.stringify(ev)}\n\n`);
          }
        } catch (err) {
          logger.error("presence poll failed", err);
        }
      };

      timers.push(setInterval(() => void poll(), POLL_INTERVAL_MS));
      timers.push(
        setInterval(() => send(`:keep-alive\n\n`), KEEPALIVE_INTERVAL_MS),
      );

      // Close cleanly when the client navigates away / aborts the request.
      request.signal.addEventListener("abort", cleanup);
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
