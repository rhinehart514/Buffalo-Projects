"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { toast } from "sonner";

import { Button, Surface } from "@/components/ui-next";
import { Lock } from "@/icons";
import { logger } from "@/utils/logger";

/**
 * Rendered inside the /b/[handle] not-found boundary — the server has already
 * sent a REAL HTTP 404 (crawlers, curl, and non-JS agents get the standard
 * 404 page, passed in as server-rendered children).
 *
 * Client-side, if the signed-in viewer owns the handle in the URL, the 404
 * content swaps for their record's true state and the explicit publish
 * action. The owner check uses only the viewer's own /api/builder data —
 * the gate never probes the requested handle, so a private record stays
 * indistinguishable from a nonexistent one for everyone else.
 */

type GateState = "checking" | "owner";

function handleFromPath(): string {
  const match = window.location.pathname.match(/^\/b\/([^/]+)\/?$/);
  return match?.[1] ? decodeURIComponent(match[1]) : "";
}

export function OwnerPrivateGate({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [state, setState] = useState<GateState>("checking");
  const [privacy, setPrivacy] = useState<string>("private");
  const [publishing, setPublishing] = useState(false);

  useEffect(() => {
    const handle = handleFromPath();
    if (!handle) {
      return;
    }
    let active = true;
    void (async () => {
      try {
        const { getAuth, onAuthStateChanged } = await import("firebase/auth");
        const auth = getAuth();
        const unsub = onAuthStateChanged(auth, (user) => {
          unsub();
          if (!user) {
            return; // stays on the 404 content
          }
          void (async () => {
            try {
              const token = await user.getIdToken();
              const res = await fetch("/api/builder", {
                headers: { Authorization: `Bearer ${token}` },
              });
              const data = res.ok
                ? ((await res.json()) as {
                    builder?: { handle?: string; privacy?: string } | null;
                  })
                : { builder: null };
              if (!active) {
                return;
              }
              if (data.builder?.handle === handle) {
                setPrivacy(data.builder.privacy ?? "private");
                setState("owner");
              }
            } catch {
              // Stay on the 404 content.
            }
          })();
        });
      } catch {
        // Firebase unavailable — stay on the 404 content.
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  if (state !== "owner") {
    return <>{children}</>;
  }

  const publish = async () => {
    setPublishing(true);
    try {
      const { getAuth } = await import("firebase/auth");
      const token = await getAuth().currentUser?.getIdToken();
      if (!token) {
        toast.error("Sign in required.");
        setPublishing(false);
        return;
      }
      const res = await fetch("/api/builder/me/privacy", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ privacy: "public" }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as {
          error?: string;
        };
        toast.error(data.error ?? "Couldn't publish. Try again.");
        setPublishing(false);
        return;
      }
      toast.success("Your record is live.");
      router.refresh();
    } catch (err) {
      logger.error("Publish from owner gate failed:", err);
      toast.error("Couldn't publish. Try again.");
      setPublishing(false);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4">
      <Surface
        variant="panel"
        radius="lg"
        padding="lg"
        className="w-full max-w-[480px]"
      >
        <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-foreground-tertiary">
          <Lock className="size-3" strokeWidth={2} aria-hidden="true" />
          Only you can see this
        </p>
        <h1 className="mt-3 text-[22px] font-semibold tracking-tight text-foreground">
          {privacy === "link"
            ? "Your record is link-only."
            : "Your record is private."}
        </h1>
        <p className="mt-2 text-[13px] leading-6 text-foreground-secondary">
          {privacy === "link"
            ? "This page only opens with your share link. Without the token it returns a 404 — including for you, here."
            : "This page returns a 404 for everyone else. Publish when you're ready:"}{" "}
          publishing shows your identity and the projects you&apos;ve set
          public. Private projects and work entries stay private either way.
        </p>
        <div className="mt-5 flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="primary"
            size="sm"
            isLoading={publishing}
            onClick={() => void publish()}
          >
            Publish record
          </Button>
          <Button asChild variant="secondary" size="sm">
            <a href="/app">Open workspace</a>
          </Button>
          <Button asChild variant="ghost" size="sm">
            <a href="/app/settings">Visibility settings</a>
          </Button>
        </div>
      </Surface>
    </main>
  );
}
