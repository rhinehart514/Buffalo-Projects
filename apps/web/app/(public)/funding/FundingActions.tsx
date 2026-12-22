"use client";

import { useEffect, useState } from "react";

import styles from "./Funding.module.css";

import { Button, ButtonLink } from "@/components/ui/Button";

/** Copies instructions your own AI can follow to apply with you. */
export function ApplyWithAI({ prompt }: { readonly prompt: string }) {
  const [copied, setCopied] = useState<"done" | "failed" | null>(null);
  useEffect(() => {
    if (!copied) {
      return undefined;
    }
    const timer = window.setTimeout(() => setCopied(null), 4000);
    return () => window.clearTimeout(timer);
  }, [copied]);

  return (
    <Button
      variant="secondary"
      type="button"
      aria-live="polite"
      onClick={() => {
        navigator.clipboard
          .writeText(prompt)
          .then(() => setCopied("done"))
          .catch(() => setCopied("failed"));
      }}
    >
      {copied === "done"
        ? "Copied. Paste it into your AI"
        : copied === "failed"
          ? "Couldn’t copy. Try again"
          : "Apply with your AI"}
    </Button>
  );
}

/**
 * The three moves on a program: apply on the organizer's site, keep its date,
 * or hand it to your own AI with instructions it can follow. Nothing is sent
 * from here; the founder applies.
 */
export function FundingActions({
  applyUrl,
  applyHost,
  calendarHref,
  calendarLabel,
  agentPrompt,
}: {
  readonly applyUrl: string;
  readonly applyHost: string;
  /** Null for a rolling program: there's no date to keep. */
  readonly calendarHref: string | null;
  readonly calendarLabel: string;
  readonly agentPrompt: string;
}) {
  return (
    <div className={styles["actions"]}>
      <ButtonLink href={applyUrl} target="_blank" rel="noreferrer">
        Apply on {applyHost}
      </ButtonLink>
      <ApplyWithAI prompt={agentPrompt} />
      {calendarHref ? (
        <ButtonLink variant="ghost" href={calendarHref} download>
          {calendarLabel}
        </ButtonLink>
      ) : null}
    </div>
  );
}
