"use client";

import { IconBuildingStore } from "@tabler/icons-react";
import { useState, useCallback } from "react";
import { toast } from "sonner";

export function ConnectGBPCard() {
  const [connecting, setConnecting] = useState(false);

  const handleConnect = useCallback(() => {
    setConnecting(true);
    void (async () => {
      try {
        const { getAuth } = await import("firebase/auth");
        const currentUser = getAuth().currentUser;
        if (!currentUser) {
          toast.error("Please sign in to connect Google Business Profile.");
          setConnecting(false);
          return;
        }
        const token = await currentUser.getIdToken();
        const res = await fetch("/api/gbp/connect", {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (!res.ok) {
          const err = (await res.json().catch(() => ({}))) as {
            error?: string;
          };
          toast.error(
            err.error ||
              "Google Business Profile connection is not available right now.",
          );
          setConnecting(false);
          return;
        }
        const data = (await res.json()) as { url?: string };
        if (data.url) {
          window.location.href = data.url;
          return;
        }
        toast.error(
          "Could not start Google Business Profile connection. Please try again.",
        );
        setConnecting(false);
      } catch (err) {
        console.error("Failed to res:", err);
        toast.error(
          "Something went wrong connecting to Google Business Profile.",
        );
        setConnecting(false);
      }
    })();
  }, []);

  return (
    <div className="rounded-xl border border-border bg-card p-6 space-y-4">
      <div className="flex items-center gap-3">
        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10">
          <IconBuildingStore size={24} className="text-primary" />
        </div>
        <div>
          <h3 className="text-sm font-semibold text-foreground">
            Connect Google Business Profile
          </h3>
          <p className="text-xs text-muted-foreground mt-0.5">
            Auto-update your project page with reviews, ratings, and customer
            engagement.
          </p>
        </div>
      </div>

      <button
        onClick={handleConnect}
        disabled={connecting}
        className="w-full rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-foreground hover:brightness-110 transition-all disabled:opacity-50"
      >
        {connecting ? "Connecting..." : "Connect Google Business Profile"}
      </button>

      <p className="text-[10px] text-muted-foreground/60 text-center">
        For businesses with a Google Business Profile. Your data stays private.
      </p>
    </div>
  );
}
