"use client";

import { useSearchParams } from "next/navigation";
import { useState } from "react";


import { JoinAccountCreationStep } from "./JoinAccountCreationStep";
import { JoinArtifactPreviewStep } from "./JoinArtifactPreviewStep";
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
  const [visibilityIntent, setVisibilityIntent] =
    useState<VisibilityIntent>("link");

  // Token invite flow is preserved unchanged
  if (token) {
    return <JoinTokenInvite token={token} />;
  }

  if (user) {
    return (
      <FocusShell>
        <div className="space-y-3 text-center py-4">
          <p className="text-[15px] font-semibold text-foreground">
            You already have an account.
          </p>
          <AuthTextLink href="/app" className="block text-[13px]">
            Go to Now &rarr;
          </AuthTextLink>
        </div>
      </FocusShell>
    );
  }

  return (
    <FocusShell
      align={step === "input" ? "center" : "top"}
      cardClassName="border-primary/10 shadow-2xl shadow-primary/10"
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
            setStep("preview");
          }}
        />
      )}

      {step === "preview" && artifact && (
        <JoinArtifactPreviewStep
          artifact={artifact}
          visibilityIntent={visibilityIntent}
          onVisibilityIntent={setVisibilityIntent}
          onConfirm={(intent) => {
            setVisibilityIntent(intent);
            setStep("account");
          }}
          onBack={() => setStep("input")}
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
