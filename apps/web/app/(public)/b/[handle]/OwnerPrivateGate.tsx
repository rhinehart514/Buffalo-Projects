"use client";

import { notFound, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";

import { Button, Surface } from "@/components/ui-next";
import { Lock } from "@/icons";
import { logger } from "@/utils/logger";

/**
 * Rendered at /b/[handle] when the public lookup found nothing — which is
 * either a handle that doesn't exist or a record set to private/link-only.
 *
 * For everyone except the record's owner this renders the standard 404 (via
 * notFound()), so a private record is indistinguishable from a nonexistent
 * one — no information leaks. The owner check uses only the viewer's own
 * /api/builder data; the gate never probes the requested handle.
 *
 * The owner instead sees their record's true state and the explicit publish
 * action — publishing is always a deliberate step, never a side effect.
 */

type GateState = "checking" | "owner" | "deny";

export function OwnerPrivateGate({ handle }: { handle: string }) {
  const router = useRouter();
  const [state, setState] = useState<GateState>("checking");
  const [privacy, setPrivacy] = useState<string>("private");
  const [publishing, setPublishing] = useState(false);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const { getAuth, onAuthStateChanged } = await import("firebase/auth");
        const auth = getAuth();
        const unsub = onAuthStateChanged(auth, (user) => {
          unsub();
          if (!user) {
            if (active) {
              setState("deny");
            }
            return;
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
              } else {
                setState("deny");
              }
            } catch {
              if (active) {
                setState("deny");
              }
            }
          })();
        });
      } catch {
        if (active) {
          setState("deny");
        }
      }
    })();
    return () => {
      active = false;
    };
  }, [handle]);

  if (state === "deny") {
    notFound();
  }

  if (state === "checking") {
    return (
      <main className="flex min-h-screen items-center justify-center bg-background" />
    );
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
