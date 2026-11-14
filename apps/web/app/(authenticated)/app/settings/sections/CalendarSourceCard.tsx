"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

import { SourceRow } from "../components/SourceRow";

import { sourceFetch } from "./sourceFetch";

import { Button } from "@/components/ui/Button";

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

  const load = useCallback(async () => {
    try {
      const res = await sourceFetch("/api/google/connect?action=status");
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
      const res = await sourceFetch("/api/google/connect", {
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

  return (
    <SourceRow
      name="Google Calendar"
      detail={status?.email ?? "saved connection"}
      status={{ word: "Import paused" }}
      says="Calendar imports are paused. This saved connection is kept only so you can disconnect it."
      collapsible={collapsible}
      action={
        <Button
          type="button"
          variant="ghost"
          size="md"
          disabled={working}
          status={working ? "pending" : undefined}
          onClick={() => void disconnect()}
        >
          {working ? "Working…" : "Disconnect"}
        </Button>
      }
    />
  );
}
