"use client";

import { useEffect, useState } from "react";
import { z } from "zod";

import { Card, MessageState, Shell } from "../../[token]/VouchShell";

import { FullPageLoader } from "@/components/status/FullPageLoader";
import { Button } from "@/components/ui/Button";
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
  }, [path]);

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
      <MessageState title="There’s nothing to take back.">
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
              className="text-link"
              aria-hidden
            />
            <h1 className="font-sans text-title font-medium text-ink">
              Your vouch is gone.
            </h1>
            <p className="text-body leading-body text-ink-2">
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
      <MessageState title="We couldn’t load this vouch.">
        Something went wrong. Reload to try again.
      </MessageState>
    );
  }

  return (
    <Shell>
      <Card>
        <div className="flex flex-col gap-5">
          <div className="flex flex-col gap-1.5">
            <h1 className="font-sans text-title font-medium text-ink">
              Take back your vouch
            </h1>
            <p className="text-control leading-body text-ink-2">
              {preview.projectName
                ? `You said this about ${preview.builderName}'s ${preview.projectName}.`
                : `You said this about ${preview.builderName}.`}{" "}
              Taking it back deletes it. It can&rsquo;t be undone.
            </p>
          </div>
          <blockquote className="flex flex-col gap-2 border-l border-line pl-4">
            <p className="text-body leading-body text-ink">{preview.text}</p>
            {preview.authorName ? (
              <p className="text-meta text-ink-2">{preview.authorName}</p>
            ) : null}
          </blockquote>
          {status.name === "failed" ? (
            <p role="alert" className="text-control text-error-ink">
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
