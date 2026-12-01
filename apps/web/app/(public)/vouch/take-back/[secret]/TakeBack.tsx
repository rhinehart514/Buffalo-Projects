"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { z } from "zod";

import { Card, MessageState, Shell } from "../../[token]/VouchShell";

import { FullPageLoader } from "@/components/status/FullPageLoader";
import { Button, ButtonLink } from "@/components/ui/Button";
import { CheckCircle2 } from "@/icons";

const previewSchema = z.object({
  builderName: z.string(),
  projectName: z.string().nullable(),
  authorName: z.string().nullable(),
  text: z.string().nullable(),
});
type Preview = z.infer<typeof previewSchema>;

type Status =
  | { name: "loading" }
  | { name: "ready"; preview: Preview }
  | { name: "withdrawing"; preview: Preview }
  | { name: "withdrawn" }
  | { name: "gone" }
  | { name: "failed"; preview: Preview | null };

/**
 * The witness's way back. The link is the only proof they need: it was shown
 * once, right after they vouched, and withdrawing deletes what they said.
 */
export function TakeBack({ secret }: { secret: string }) {
  const [status, setStatus] = useState<Status>({ name: "loading" });
  const [attempt, setAttempt] = useState(0);
  const path = `/api/vouch/take-back/${encodeURIComponent(secret)}`;

  useEffect(() => {
    const controller = new AbortController();
    void (async () => {
      try {
        const response = await fetch(path, { signal: controller.signal });
        if (response.status === 404) {
          setStatus({ name: "gone" });
          return;
        }
        if (!response.ok) {
          setStatus({ name: "failed", preview: null });
          return;
        }
        setStatus({
          name: "ready",
          preview: previewSchema.parse(await response.json()),
        });
      } catch (error) {
        if (!(error instanceof Error && error.name === "AbortError")) {
          setStatus({ name: "failed", preview: null });
        }
      }
    })();
    return () => controller.abort();
  }, [path, attempt]);

  async function withdraw(preview: Preview) {
    setStatus({ name: "withdrawing", preview });
    try {
      const response = await fetch(path, { method: "DELETE" });
      if (response.status === 404) {
        setStatus({ name: "gone" });
      } else {
        setStatus(
          response.ok ? { name: "withdrawn" } : { name: "failed", preview },
        );
      }
    } catch {
      setStatus({ name: "failed", preview });
    }
  }

  if (status.name === "loading") {
    return (
      <Shell>
        <FullPageLoader message="Loading your vouch" fullHeight={false} />
      </Shell>
    );
  }

  if (status.name === "gone") {
    return (
      <MessageState
        title="There’s nothing to take back."
        action={
          <ButtonLink render={<Link href="/" />} variant="secondary" size="lg">
            Go to Buffalo Projects
          </ButtonLink>
        }
      >
        This vouch is already gone, or the link isn&rsquo;t the one we gave you.
      </MessageState>
    );
  }

  if (status.name === "withdrawn") {
    return (
      <Shell>
        <Card>
          <div role="status" className="flex flex-col gap-4">
            <CheckCircle2
              size={24}
              strokeWidth={1.5}
              className="text-success"
              aria-hidden
            />
            <h1 className="font-sans text-[22px] font-bold text-foreground">
              Your vouch is gone.
            </h1>
            <p className="text-[14px] leading-relaxed text-foreground-secondary">
              It&rsquo;s off their page and deleted. This link won&rsquo;t work
              again.
            </p>
          </div>
        </Card>
      </Shell>
    );
  }

  const preview = status.preview;
  if (!preview) {
    return (
      <MessageState
        title="We couldn’t load this vouch."
        action={
          <Button
            type="button"
            variant="secondary"
            size="lg"
            onClick={() => {
              setStatus({ name: "loading" });
              setAttempt((count) => count + 1);
            }}
          >
            Try again
          </Button>
        }
      >
        Nothing was changed. Try again in a minute.
      </MessageState>
    );
  }

  return (
    <Shell>
      <Card>
        <div className="flex flex-col gap-5">
          <div className="flex flex-col gap-1.5">
            <h1 className="font-sans text-[18px] font-semibold text-foreground">
              Take back your vouch
            </h1>
            <p className="text-[13px] leading-relaxed text-foreground-secondary">
              {preview.projectName
                ? `You said this about ${preview.builderName}'s ${preview.projectName}.`
                : `You said this about ${preview.builderName}.`}{" "}
              Taking it back deletes it. It can&rsquo;t be undone.
            </p>
          </div>
          <blockquote className="flex flex-col gap-2 border-l border-border pl-4">
            <p className="text-[14px] leading-relaxed text-foreground">
              {preview.text}
            </p>
            {preview.authorName ? (
              <p className="text-[12px] text-foreground-secondary">
                {preview.authorName}
              </p>
            ) : null}
          </blockquote>
          {status.name === "failed" ? (
            <p role="alert" className="text-[13px] text-destructive">
              Couldn’t take it back. Try again.
            </p>
          ) : null}
          <Button
            type="button"
            size="lg"
            className="w-full"
            status={status.name === "withdrawing" ? "pending" : undefined}
            onClick={() => void withdraw(preview)}
          >
            Take it back
          </Button>
        </div>
      </Card>
    </Shell>
  );
}
