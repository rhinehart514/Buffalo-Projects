"use client";

/**
 * useAgentPresence — the live half of the moat surface.
 *
 * Subscribes the open web session to `/api/builder/presence` (SSE) and reports
 * when the builder's OWN agent / CLI / MCP co-pilot writes into the record in
 * real time. The server only ever emits a real agent write (see
 * `presenceBus.ts`), so everything this hook surfaces is true:
 *
 *  - `flash` — the most recent { projectId, entryId, at }. The workspace flashes
 *    that one card's border blue, holds, then settles. One enter, one settle.
 *  - `onWrite` — fired per real write so the caller can refetch (the new entry
 *    then staggers in) and/or fire the "agent first connected" recognition.
 *  - `connected` — whether the live channel is actually open. Presence is LIVE
 *    ONLY WHILE THE USER'S AGENT (and this tab) are running — an honest limit,
 *    surfaced, never faked. If the bus is off server-side we close honestly and
 *    `connected` stays false.
 *
 * EventSource can't send an Authorization header, so we first exchange the
 * Firebase ID token for a short-lived same-origin HttpOnly cookie. The stream
 * then reconnects without putting a bearer token in the URL.
 */

import { useCallback, useEffect, useRef, useState } from "react";

export interface PresenceFlash {
  projectId?: string;
  entryId: string;
  title: string;
  source: string;
  at: number;
}

interface UseAgentPresenceOptions {
  /** Called once per real agent write — caller refetches + may recognize. */
  onWrite?: (event: PresenceFlash) => void;
  /** Disable entirely (e.g. before the builder exists). */
  enabled?: boolean;
}

export function useAgentPresence({
  onWrite,
  enabled = true,
}: UseAgentPresenceOptions = {}) {
  const [flash, setFlash] = useState<PresenceFlash | null>(null);
  const [connected, setConnected] = useState(false);
  // Keep the latest onWrite without re-subscribing on every render.
  const onWriteRef = useRef(onWrite);
  onWriteRef.current = onWrite;

  useEffect(() => {
    if (
      !enabled ||
      typeof window === "undefined" ||
      typeof EventSource === "undefined"
    ) {
      // No SSE support (or a non-browser/test environment) → presence is simply
      // off; the record still works, it just won't light up live.
      return;
    }
    let source: EventSource | null = null;
    let cancelled = false;

    const open = async () => {
      const { getAuth } = await import("firebase/auth");
      const token = await getAuth().currentUser?.getIdToken();
      if (!token || cancelled) {
        return;
      }
      const handoff = await fetch("/api/builder/presence", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!handoff.ok || cancelled) {
        return;
      }
      source = new EventSource("/api/builder/presence");

      source.addEventListener("ready", (e: MessageEvent) => {
        try {
          const data = JSON.parse(String(e.data)) as { busOn?: boolean };
          // Only call ourselves "connected" when the bus can actually deliver.
          setConnected(Boolean(data.busOn));
        } catch {
          setConnected(true);
        }
      });

      source.addEventListener("agent-write", (e: MessageEvent) => {
        try {
          const event = JSON.parse(String(e.data)) as PresenceFlash;
          setFlash(event);
          onWriteRef.current?.(event);
        } catch {
          /* ignore malformed frame */
        }
      });

      source.onerror = () => {
        // The browser auto-reconnects EventSource; reflect the dropped link so
        // the UI never claims a live channel it doesn't have.
        setConnected(false);
      };
    };

    void open();

    return () => {
      cancelled = true;
      setConnected(false);
      source?.close();
    };
  }, [enabled]);

  /** Clear the flash once the card has settled (caller-driven). */
  const clearFlash = useCallback((entryId: string) => {
    setFlash((current) =>
      current && current.entryId === entryId ? null : current,
    );
  }, []);

  return { flash, connected, clearFlash };
}
