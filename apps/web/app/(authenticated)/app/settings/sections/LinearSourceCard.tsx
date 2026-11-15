"use client";

import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

import { SourceRow } from "../components/SourceRow";

import { sourceFetch } from "./sourceFetch";

import { Button } from "@/components/ui/Button";

interface LinearStatus {
  connected: boolean;
  workspaceName: string | null;
  webhookRegistered: boolean;
  configured: boolean;
}

/**
 * Linear — the cleanest webhook source. Connect once (OAuth); we auto-register
 * a webhook, and completed issues aggregate onto your record automatically.
 * High-signal → kept, not drafted. Wired into Connections by `SourcesSection`.
 */
export function LinearSourceCard({
  collapsible = false,
}: {
  /** Render as a compact, expand-on-demand row inside Connections. */
  collapsible?: boolean;
} = {}) {
  const [status, setStatus] = useState<LinearStatus | null>(null);
  const [working, setWorking] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await sourceFetch("/api/linear/connect?action=status");
      if (!res.ok) {
        return;
      }
      setStatus((await res.json()) as LinearStatus);
    } catch {
      // Leave null — honest default render.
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
      const res = await sourceFetch("/api/linear/connect", {
        headers: { Accept: "application/json" },
      });
      if (!res.ok) {
        toast.error("Linear isn't configured yet");
        return;
      }
      const data = (await res.json()) as { url?: string };
      if (data.url) {
        window.location.href = data.url;
      }
    } catch {
      toast.error("Could not start Linear connect");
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
      const res = await sourceFetch("/api/linear/connect", {
        method: "DELETE",
      });
      if (!res.ok) {
        toast.error("Could not disconnect");
        return;
      }
      toast.success("Linear disconnected");
      await load();
    } catch {
      toast.error("Could not disconnect");
    } finally {
      setWorking(false);
    }
  };

  const connected = Boolean(status?.connected);

  const action = (
    <Button
      type="button"
      variant={connected ? "ghost" : "secondary"}
      size="md"
      disabled={working}
      status={working ? "pending" : undefined}
      onClick={() => void (connected ? disconnect() : connect())}
    >
      {working
        ? "Working…"
        : connected
          ? status?.webhookRegistered
            ? "Disconnect"
            : "Reconnect"
          : "Connect"}
    </Button>
  );

  return (
    <SourceRow
      name="Linear"
      detail={
        connected
          ? (status?.workspaceName ?? undefined)
          : "turns finished issues into your record"
      }
      status={
        connected
          ? { word: "Connected", good: true }
          : { word: "Not connected" }
      }
      says={
        connected
          ? status?.webhookRegistered
            ? "Completed issues are added to your record automatically."
            : "Connected, but the webhook didn’t register. Reconnect to finish."
          : "Connect once and completed issues are added to your record automatically."
      }
      collapsible={collapsible}
      action={action}
    />
  );
}
