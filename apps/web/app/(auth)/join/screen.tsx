"use client";

import { useSearchParams } from "next/navigation";
import { useState } from "react";

import { JoinAccountCreationStep } from "./JoinAccountCreationStep";
import { JoinProjectInputStep } from "./JoinProjectInputStep";
import type { JoinStep, VisibilityIntent } from "./JoinShared";
import { JoinTokenInvite } from "./JoinTokenInvite";

import { AuthTextLink, FocusShell } from "@/components/auth/FocusShell";
import type { ParsedArtifact } from "@/services/artifactParserService";
import { useAuthStore } from "@/stores/authStore";

export function JoinScreen() {
  const searchParams = useSearchParams();
  const token = searchParams.get("token");
  const { user } = useAuthStore();

  const [step, setStep] = useState<JoinStep>("input");
  const [artifact, setArtifact] = useState<ParsedArtifact | null>(null);
  const [rawInput, setRawInput] = useState("");
  // Projects are created link-only by default (privacy invariant); the builder
  // chooses to publish later from /app — so join no longer asks visibility.
  const visibilityIntent: VisibilityIntent = "link";

  // Token invite flow is preserved unchanged
  if (token) {
    return <JoinTokenInvite token={token} />;
  }

  if (user) {
    return (
      <FocusShell>
        <div className="flex flex-col gap-3 py-4 text-center">
          <p className="text-[15px] font-semibold text-foreground">
            You already have an account.
          </p>
          <AuthTextLink href="/app" className="block text-[13px]">
            Open workspace &rarr;
          </AuthTextLink>
        </div>
      </FocusShell>
    );
  }

  return (
    <FocusShell
      align={step === "input" ? "center" : "top"}
      maxWidth={step === "input" ? 820 : 440}
      cardClassName="border-border shadow-sm"
      fineprint={
        <p className="text-[13px] text-foreground-secondary">
          Already have an account?{" "}
          <AuthTextLink href="/signin">Sign in &rarr;</AuthTextLink>
        </p>
      }
    >
      {step === "input" && (
        <JoinProjectInputStep
          onArtifact={(parsed, raw) => {
            setArtifact(parsed);
            setRawInput(raw);
            setStep("account");
          }}
        />
      )}

      {step === "account" && artifact && (
        <JoinAccountCreationStep
          artifact={artifact}
          rawInput={rawInput}
          visibilityIntent={visibilityIntent}
          onBack={() => setStep("input")}
        />
      )}
    </FocusShell>
  );
}
