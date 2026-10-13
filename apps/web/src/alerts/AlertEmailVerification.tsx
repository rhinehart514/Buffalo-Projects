"use client";

import { useState } from "react";

import { Button } from "@/components/ui/Button";
import { authService } from "@/services/firebaseAuth";

type SendState = "idle" | "sending" | "sent" | "error";

/**
 * Digests only go to verified addresses (`AlertsStore.recipients`), so an
 * unverified person is told why and offered the verification email.
 */
export function AlertEmailVerification({
  email,
  send = () => authService.sendVerificationEmail(),
}: {
  email: string | null;
  send?: () => Promise<void>;
}) {
  const [state, setState] = useState<SendState>("idle");

  async function sendVerification() {
    setState("sending");
    try {
      await send();
      setState("sent");
    } catch {
      setState("error");
    }
  }

  return (
    <div className="flex flex-col items-start gap-2">
      <p className="text-sm text-foreground-secondary">
        {`Alert emails only go to a verified address. Verify ${email ?? "your email"} to receive them.`}
      </p>
      <Button
        type="button"
        variant="secondary"
        size="sm"
        disabled={state === "sending" || state === "sent"}
        onClick={() => void sendVerification()}
      >
        {state === "sent"
          ? "Verification email sent"
          : "Send verification email"}
      </Button>
      <p role="status" className="text-xs text-foreground-secondary">
        {state === "sent"
          ? "Open the link in that email. Alerts start with the next digest."
          : state === "error"
            ? "Could not send the verification email. Wait a minute and try again."
            : ""}
      </p>
    </div>
  );
}
