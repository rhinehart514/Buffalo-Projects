"use client";

import { Calendar, ChevronDown } from "lucide-react";
import { useCallback, useEffect, useId, useState } from "react";
import { toast } from "sonner";

import { SettingsRow } from "../components/SettingsAtoms";

import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/utils";

async function authedFetch(input: string, init?: RequestInit) {
  const { getAuth } = await import("firebase/auth");
  const token = await getAuth().currentUser?.getIdToken();
  if (!token) {
    throw new Error("Sign in required");
  }
  return fetch(input, {
    ...init,
    headers: {
      ...(init?.headers ?? {}),
      Authorization: `Bearer ${token}`,
    },
  });
}

interface CalendarStatus {
  connected: boolean;
  email: string | null;
  configured: boolean;
}

/**
 * Google Calendar — the highest-value non-code self-fill source. Connect once
 * (OAuth); a daily poll reads recent events, classifies which look like real
 * work, and drafts those. Calendar events ALWAYS arrive as dismissible drafts
 * (never auto-published as work). Wired into Connections by `SourcesSection`.
 */
export function CalendarSourceCard({
  collapsible = false,
}: {
  /** Render as a compact, expand-on-demand row inside Connections. */
  collapsible?: boolean;
} = {}) {
  const [status, setStatus] = useState<CalendarStatus | null>(null);
  const [working, setWorking] = useState(false);
  const [open, setOpen] = useState(!collapsible);
  const bodyId = useId();

  const load = useCallback(async () => {
    try {
      const res = await authedFetch("/api/google/connect?action=status");
      if (!res.ok) {
        return;
      }
      setStatus((await res.json()) as CalendarStatus);
    } catch {
      // Leave null — the card renders its honest default.
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const connect = async () => {
    if (working) {
      return;
    }
    setWorking(true);
    try {
      const res = await authedFetch("/api/google/connect", {
        headers: { Accept: "application/json" },
      });
      if (!res.ok) {
        toast.error("Calendar isn't configured yet");
        return;
      }
      const data = (await res.json()) as { url?: string };
      if (data.url) {
        window.location.href = data.url;
      }
    } catch {
      toast.error("Could not start Calendar connect");
    } finally {
      setWorking(false);
    }
  };

  const disconnect = async () => {
    if (working) {
      return;
    }
    setWorking(true);
    try {
      const res = await authedFetch("/api/google/connect", {
        method: "DELETE",
      });
      if (!res.ok) {
        toast.error("Could not disconnect");
        return;
      }
      toast.success("Calendar disconnected");
      await load();
    } catch {
      toast.error("Could not disconnect");
    } finally {
      setWorking(false);
    }
  };

  const connected = Boolean(status?.connected);

  const title = (
    <div className="flex min-w-0 items-center gap-2">
      <span className="text-foreground-secondary">
        <Calendar size={16} strokeWidth={1.7} />
      </span>
      <p className="text-[14px] font-medium text-foreground">Google Calendar</p>
      <span className="truncate text-[12px] text-foreground-secondary">
        {connected ? (status?.email ?? "connected") : "work sessions → drafts"}
      </span>
      {connected && (
        <Badge variant="success" appearance="light" size="sm">
          Connected
        </Badge>
      )}
    </div>
  );

  const action = (
    <Button
      type="button"
      variant={connected ? "ghost" : "secondary"}
      size="md"
      disabled={working}
      onClick={() => void (connected ? disconnect() : connect())}
    >
      {working ? "Working…" : connected ? "Disconnect" : "Connect"}
    </Button>
  );

  const detail = (
    <p className="text-[13px] leading-relaxed text-foreground-secondary">
      {connected
        ? "Events that look like real work arrive as drafts you keep or discard — never published automatically."
        : "Connect once and work-shaped events arrive as drafts you keep or discard. Meetings are never published as work on their own."}
    </p>
  );

  if (!collapsible) {
    return (
      <SettingsRow>
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0 flex-1">
            {title}
            <div className="mt-1">{detail}</div>
          </div>
          {action}
        </div>
      </SettingsRow>
    );
  }

  return (
    <SettingsRow>
      <div className="flex flex-col gap-3">
        <button
          type="button"
          aria-expanded={open}
          aria-controls={bodyId}
          onClick={() => setOpen((v) => !v)}
          className="-mx-1 flex items-center justify-between gap-3 rounded-control px-1 py-0.5 text-left transition-colors hover:bg-foreground/[0.03]"
        >
          {title}
          <ChevronDown
            size={16}
            strokeWidth={1.7}
            className={cn(
              "shrink-0 text-foreground-secondary transition-transform",
              open && "rotate-180",
            )}
          />
        </button>
        <div
          id={bodyId}
          hidden={!open}
          className="flex flex-wrap items-end justify-between gap-4"
        >
          <div className="min-w-0 flex-1">{detail}</div>
          {action}
        </div>
      </div>
    </SettingsRow>
  );
}
