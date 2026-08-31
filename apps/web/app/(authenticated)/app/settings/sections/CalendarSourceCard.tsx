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
}

/**
 * Compatibility control for owners who still have a stored Calendar token.
 * New connections and automatic imports are paused; the owner can disconnect.
 */
export function CalendarSourceCard({
  collapsible = false,
}: {
  /** Render as a compact, expand-on-demand row inside Connections. */
  collapsible?: boolean;
} = {}) {
  const [status, setStatus] = useState<CalendarStatus | null>(null);
  const [loaded, setLoaded] = useState(false);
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
      // Leave null; no compatibility control is shown without saved state.
    } finally {
      setLoaded(true);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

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

  if (!loaded || !connected) {
    return null;
  }

  const title = (
    <div className="flex min-w-0 items-center gap-2">
      <span className="text-foreground-secondary">
        <Calendar size={16} strokeWidth={1.7} />
      </span>
      <p className="text-[14px] font-medium text-foreground">Google Calendar</p>
      <span className="truncate text-[12px] text-foreground-secondary">
        {status?.email ?? "saved connection"}
      </span>
      <Badge variant="secondary" appearance="light" size="sm">
        Import paused
      </Badge>
    </div>
  );

  const action = (
    <Button
      type="button"
      variant="ghost"
      size="md"
      disabled={working}
      onClick={() => void disconnect()}
    >
      {working ? "Working…" : "Disconnect"}
    </Button>
  );

  const detail = (
    <p className="text-[13px] leading-relaxed text-foreground-secondary">
      This saved connection is retained so you can disconnect it safely.
      Automatic Calendar imports are paused.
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
