import { createHmac, timingSafeEqual } from "node:crypto";

import { verifyAuth } from "@/lib/auth";
import { presenceBusEnabled, readAgentWritesSince } from "@/lib/presenceBus";
import { logger } from "@/utils/logger";

/**
 * GET /api/builder/presence  (Server-Sent Events)
 *
 * The open web session subscribes here; we emit one event whenever the
 * builder's record receives an *agent-sourced* write (their own agent / CLI /
 * MCP co-pilot via `workEntryService`). Payload = the touched `projectId` (+
 * minimal entry info) so the workspace can flash that one card.
 *
 * AUTH: native `EventSource` can't set an `Authorization` header. The client
 * first POSTs its Firebase ID token to this route; that request sets a short
 * lived, signed, HttpOnly same-origin cookie. The stream then authenticates
 * from that cookie without putting a bearer token in the URL.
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
const PRESENCE_COOKIE = "buffalo-presence";
const PRESENCE_COOKIE_MAX_AGE_SECONDS = 5 * 60;

interface PresenceCookiePayload {
  uid: string;
  exp: number;
}

function presenceSecret(): string | null {
  return process.env["SESSION_SECRET"] || process.env["OAUTH_STATE_SECRET"] || null;
}

function signPresenceCookie(payload: PresenceCookiePayload, secret: string) {
  const encoded = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const signature = createHmac("sha256", secret)
    .update(encoded)
    .digest("base64url");
  return `${encoded}.${signature}`;
}

function readCookie(request: Request, name: string): string | null {
  const cookies = request.headers.get("cookie")?.split(";") ?? [];
  const prefix = `${name}=`;
  const value = cookies.map((cookie) => cookie.trim()).find((cookie) => cookie.startsWith(prefix));
  return value ? value.slice(prefix.length) : null;
}

function verifyPresenceCookie(
  value: string | null,
  secret: string,
): string | null {
  if (!value) {
    return null;
  }
  const parts = value.split(".");
  if (parts.length !== 2) {
    return null;
  }
  const [encoded, providedSignature] = parts;
  if (!encoded || !providedSignature) {
    return null;
  }
  const expectedSignature = createHmac("sha256", secret)
    .update(encoded)
    .digest("base64url");
  const expectedBytes = Buffer.from(expectedSignature);
  const providedBytes = Buffer.from(providedSignature);
  if (
    expectedBytes.length !== providedBytes.length ||
    !timingSafeEqual(expectedBytes, providedBytes)
  ) {
    return null;
  }

  try {
    const payload = JSON.parse(
      Buffer.from(encoded, "base64url").toString("utf8"),
    ) as PresenceCookiePayload;
    if (
      typeof payload.uid !== "string" ||
      !payload.uid ||
      !Number.isInteger(payload.exp) ||
      payload.exp <= Math.floor(Date.now() / 1000)
    ) {
      return null;
    }
    return payload.uid;
  } catch {
    return null;
  }
}

export async function POST(request: Request) {
  const decoded = await verifyAuth(request);
  const secret = presenceSecret();
  if (!decoded || !secret) {
    return new Response("Unauthorized", {
      status: decoded ? 503 : 401,
      headers: { "Cache-Control": "no-store" },
    });
  }

  const response = Response.json(
    { ok: true },
    { headers: { "Cache-Control": "no-store" } },
  );
  response.headers.append(
    "Set-Cookie",
    `${PRESENCE_COOKIE}=${signPresenceCookie(
      { uid: decoded.uid, exp: Math.floor(Date.now() / 1000) + PRESENCE_COOKIE_MAX_AGE_SECONDS },
      secret,
    )}; Path=/api/builder/presence; Max-Age=${PRESENCE_COOKIE_MAX_AGE_SECONDS}; HttpOnly; SameSite=Strict${process.env.NODE_ENV === "production" ? "; Secure" : ""}`,
  );
  return response;
}

export function GET(request: Request) {
  const secret = presenceSecret();
  const builderId = secret
    ? verifyPresenceCookie(readCookie(request, PRESENCE_COOKIE), secret)
    : null;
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
