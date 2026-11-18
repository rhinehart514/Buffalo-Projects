"use client";

import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";

import { say } from "@/components/patterns/Say/say";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Surface } from "@/components/ui/Surface";
import { Lock } from "@/icons";
import { getIdToken } from "@/lib/http/getIdToken";
import { useProfileOwner, type SubscribeToOwnerAuth } from "@/profile/owner";
import { logger } from "@/utils/logger";

/**
 * Rendered inside the /b/[handle] not-found boundary. Next may have already
 * streamed a 200 loading shell, but the completed document contains the
 * standard not-found page and a noindex directive.
 *
 * Client-side, if the signed-in viewer owns the handle in the URL, the 404
 * content swaps for their record's true state and the explicit publish
 * action. The owner check uses only the viewer's own /api/builder data —
 * the gate never probes the requested handle, so a private record stays
 * indistinguishable from a nonexistent one for everyone else.
 */

function handleFromPath(): string {
  const match = window.location.pathname.match(/^\/b\/([^/]+)\/?$/);
  return match?.[1] ? decodeURIComponent(match[1]) : "";
}

export function OwnerPrivateGate({
  children,
  subscribeToAuth,
  readToken = getIdToken,
}: {
  children: ReactNode;
  subscribeToAuth?: SubscribeToOwnerAuth;
  readToken?: () => Promise<string | null>;
}) {
  const router = useRouter();
  const owner = useProfileOwner(
    typeof window === "undefined" ? "" : handleFromPath(),
    subscribeToAuth,
  );
  const privacy = owner?.privacy ?? "private";
  const [publishing, setPublishing] = useState(false);

  if (!owner) {
    return <>{children}</>;
  }

  const publish = async () => {
    setPublishing(true);
    try {
      const token = await readToken();
      if (!token) {
        say({
          look: "toast",
          tone: "failed",
          text: "Sign in required.",
          irreversible: true,
        });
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
        say({
          look: "toast",
          tone: "failed",
          text:
            data.error ??
            "Couldn’t publish your public page. It’s still private.",
          irreversible: true,
        });
        setPublishing(false);
        return;
      }
      say({
        look: "toast",
        tone: "done",
        text: "Your public page is live.",
        irreversible: true,
      });
      router.refresh();
    } catch (err) {
      logger.error("Publish from owner gate failed:", err);
      say({
        look: "toast",
        tone: "failed",
        text: "Couldn’t publish your public page. It’s still private.",
        irreversible: true,
      });
      setPublishing(false);
    }
  };

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-background px-4">
      {/* An abstract, non-interactive preview of the record waiting behind the
          gate, so publishing reads as uncovering the work, not flipping a
          setting. It never renders real private content. */}
      <GhostedRecordPreview />

      <Surface
        variant="panel"
        radius="lg"
        padding="lg"
        className="relative z-10 w-full max-w-[520px] shadow-[var(--bp-shadow-overlay)]"
      >
        <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.12em] text-foreground-tertiary">
          <Lock className="size-3" strokeWidth={2} aria-hidden="true" />
          Only you can see this
        </p>
        <h1 className="mt-3 text-[26px] font-semibold leading-tight tracking-tight text-foreground sm:text-[30px]">
          {privacy === "link"
            ? "Your public page is link-only."
            : "Your work is ready. Make it visible."}
        </h1>
        <p className="mt-2.5 text-[14px] leading-6 text-foreground-secondary [text-wrap:pretty]">
          {privacy === "link"
            ? "This page only opens with your share link. Without the token it returns a 404 — including for you, here."
            : "Publishing opens the public page above: your identity and the projects you’ve set public. Private projects and work entries stay private either way."}
        </p>
        <div className="mt-6 flex flex-wrap items-center gap-2.5">
          <Button
            type="button"
            variant="continuation"
            size="md"
            status={publishing ? "pending" : undefined}
            onClick={() => void publish()}
          >
            Publish public page
          </Button>
          <ButtonLink href="/app" variant="secondary" size="md">
            Open Projects
          </ButtonLink>
        </div>
      </Surface>
    </main>
  );
}

/**
 * An abstract preview of the record's shape — the monumental focal and
 * the quiet wall — sitting behind the publish panel so the owner sees what
 * publishing uncovers. Pure atmosphere: aria-hidden and non-interactive.
 */
function GhostedRecordPreview() {
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-0 flex items-start justify-center overflow-hidden opacity-25"
    >
      <div className="mx-auto mt-20 flex w-full max-w-[1100px] flex-col gap-8 px-6 md:px-8">
        <div className="flex items-center gap-4">
          <div className="size-16 shrink-0 rounded-full bg-card" />
          <div className="flex flex-col gap-2">
            <div className="h-8 w-56 rounded bg-card" />
            <div className="h-4 w-72 rounded bg-muted/60" />
          </div>
        </div>
        <div className="h-[18rem] w-full rounded-panel bg-card shadow-[inset_0_1px_0_0_var(--bp-surface-highlight)]" />
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4 lg:gap-5">
          <div className="col-span-2 h-32 rounded-panel bg-card" />
          <div className="h-32 rounded-panel bg-card" />
          <div className="h-32 rounded-panel bg-card" />
        </div>
      </div>
    </div>
  );
}
