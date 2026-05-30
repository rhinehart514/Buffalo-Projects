"use client";

import { AuthHeader, AuthSubmitButton } from "@/components/auth/FocusShell";
import { HandleClaimer } from "@/components/auth/HandleClaimer";
import type { HandleStatus } from "@/components/auth/useHandleAvailability";
import { ArrowRight } from "@/icons";

export function JoinHandleClaimStep({
  handle,
  setHandle,
  status,
  setStatus,
  suggestions,
  onContinue,
}: {
  handle: string;
  setHandle: (next: string) => void;
  status: HandleStatus;
  setStatus: (status: HandleStatus) => void;
  suggestions?: string[];
  onContinue: () => void;
}) {
  const ready = status === "available";

  return (
    <div className="mx-auto flex w-full max-w-[560px] flex-col gap-7">
      <AuthHeader
        eyebrow="Step 1 of 3 · Claim your page"
        title="Claim your work page."
        description="One link that shows what you've actually built. Pick a handle — it's yours, and it becomes the address people open."
        className="mb-0"
      />

      <HandleClaimer
        value={handle}
        onChange={setHandle}
        onStatusChange={setStatus}
        onEnter={() => ready && onContinue()}
        suggestions={suggestions}
        autoFocus
      />

      <AuthSubmitButton
        type="button"
        onClick={onContinue}
        disabled={!ready}
        aria-label="Claim your page"
        className="mt-1"
      >
        <span className="inline-flex items-center gap-2">
          Claim your page
          <ArrowRight className="size-4" strokeWidth={2} aria-hidden="true" />
        </span>
      </AuthSubmitButton>

      <p className="text-[12px] text-foreground-secondary">
        No repo, GitHub, or payment required. You can change your handle later.
      </p>
    </div>
  );
}
