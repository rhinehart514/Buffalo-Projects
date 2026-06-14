"use client";

import { CheckSquare } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

import { SettingsRow } from "../components/SettingsAtoms";

import { Badge, Button } from "@/components/ui-next";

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
export function LinearSourceCard() {
  const [status, setStatus] = useState<LinearStatus | null>(null);
  const [working, setWorking] = useState(false);

  const load = useCallback(async () => {
    try {
      const res = await authedFetch("/api/linear/connect?action=status");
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
      const res = await authedFetch("/api/linear/connect", {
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
      const res = await authedFetch("/api/linear/connect", {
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

  return (
    <SettingsRow>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <span className="text-foreground-secondary">
              <CheckSquare size={16} strokeWidth={1.7} />
            </span>
            <p className="text-[14px] font-medium text-foreground">Linear</p>
            <span className="truncate text-[12px] text-foreground-secondary">
              {connected
                ? (status?.workspaceName ?? "connected")
                : "completed issues → record"}
            </span>
            {connected && (
              <Badge variant="success" appearance="light" size="sm">
                Connected
              </Badge>
            )}
          </div>
          <p className="mt-1 text-[13px] leading-relaxed text-foreground-secondary">
            {connected
              ? status?.webhookRegistered
                ? "Completed issues aggregate onto your record automatically."
                : "Connected, but the webhook didn't register — reconnect to finish setup."
              : "Connect once and completed issues aggregate onto your record automatically."}
          </p>
        </div>
        <Button
          type="button"
          variant={connected ? "ghost" : "secondary"}
          size="md"
          disabled={working}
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
      </div>
    </SettingsRow>
  );
}
