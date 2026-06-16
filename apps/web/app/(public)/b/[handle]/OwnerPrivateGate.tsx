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
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-background px-4">
      {/* A ghosted preview of the record waiting behind the gate — blurred,
          non-interactive, so publishing reads as uncovering the work, not
          flipping a setting. A single restrained light, not a generic orb. */}
      <GhostedRecordPreview />

      <Surface
        variant="panel"
        radius="lg"
        padding="lg"
        className="relative z-10 w-full max-w-[520px] shadow-[0_2px_4px_rgba(0,0,0,0.06),0_24px_60px_-20px_rgba(0,0,0,0.6)]"
      >
        <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-foreground-tertiary">
          <Lock className="size-3" strokeWidth={2} aria-hidden="true" />
          Only you can see this
        </p>
        <h1 className="mt-3 text-[26px] font-semibold leading-tight tracking-tight text-foreground sm:text-[30px]">
          {privacy === "link"
            ? "Your record is link-only."
            : "Your work is ready. Make it visible."}
        </h1>
        <p className="mt-2.5 text-[14px] leading-6 text-foreground-secondary [text-wrap:pretty]">
          {privacy === "link"
            ? "This page only opens with your share link. Without the token it returns a 404 — including for you, here."
            : "Publishing reveals the record above — your identity and the projects you've set public. Private projects and work entries stay private either way."}
        </p>
        <div className="mt-6 flex flex-wrap items-center gap-2.5">
          <Button
            type="button"
            variant="primary"
            size="md"
            isLoading={publishing}
            onClick={() => void publish()}
          >
            Publish record
          </Button>
          <Button asChild variant="secondary" size="md">
            <a href="/app">Open workspace</a>
          </Button>
          <Button asChild variant="ghost" size="md">
            <a href="/app/settings">Visibility settings</a>
          </Button>
        </div>
      </Surface>
    </main>
  );
}

/**
 * A blurred, decorative ghost of the record's shape — the monumental focal and
 * the quiet wall — sitting behind the publish panel so the owner sees what
 * publishing uncovers. Pure atmosphere: aria-hidden and non-interactive.
 */
function GhostedRecordPreview() {
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-0 flex items-start justify-center overflow-hidden opacity-60 blur-md [mask-image:radial-gradient(80%_60%_at_50%_30%,black,transparent)]"
    >
      <div className="mx-auto mt-20 flex w-full max-w-[1100px] flex-col gap-8 px-6 md:px-8">
        {/* atmosphere light */}
        <div className="pointer-events-none absolute -top-10 left-1/4 h-72 w-1/2 rounded-full bg-[radial-gradient(closest-side,hsl(var(--success)/0.10),transparent)]" />
        <div className="flex items-center gap-4">
          <div className="size-16 shrink-0 rounded-full bg-card" />
          <div className="flex flex-col gap-2">
            <div className="h-8 w-56 rounded bg-card" />
            <div className="h-4 w-72 rounded bg-muted/60" />
          </div>
        </div>
        <div className="h-[18rem] w-full rounded-[1.25rem] bg-card shadow-[inset_0_1px_0_0_rgba(255,255,255,0.06)]" />
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4 lg:gap-5">
          <div className="col-span-2 h-32 rounded-[1.25rem] bg-card" />
          <div className="h-32 rounded-[1.25rem] bg-card" />
          <div className="h-32 rounded-[1.25rem] bg-card" />
        </div>
      </div>
    </div>
  );
}
