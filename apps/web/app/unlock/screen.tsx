"use client";

import { useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";

import {
  AuthAlert,
  AuthHeader,
  AuthInput,
  AuthSubmitButton,
  AuthTextLink,
  FocusShell,
} from "@/components/auth/FocusShell";

/** Safe same-origin redirect target, defaulting to the app hub. */
function safeRedirect(raw: string | null): string {
  if (raw && raw.startsWith("/") && !raw.startsWith("//")) {
    return raw;
  }
  return "/app";
}

export function UnlockScreen() {
  const searchParams = useSearchParams();
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!code.trim() || submitting) {
      return;
    }

    setError(null);
    setSubmitting(true);

    try {
      const res = await fetch("/api/unlock", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: code.trim() }),
      });

      if (res.ok) {
        // Full navigation so middleware re-runs with the fresh cookie.
        window.location.href = safeRedirect(searchParams.get("redirect"));
        return;
      }

      setError(
        res.status === 401
          ? "That code didn't work. Check it and try again."
          : "Something went wrong. Try again.",
      );
    } catch {
      setError("Couldn't reach the server. Check your connection.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <FocusShell
      fineprint={
        <p className="text-[13px] text-foreground-secondary">
          Just looking around?{" "}
          <AuthTextLink href="/">Back to home &rarr;</AuthTextLink>
        </p>
      }
    >
      <AuthHeader
        eyebrow="Opening Monday"
        title="Enter your code."
        description="Buffalo Projects is in soft launch. Drop in the code you were given to get in early."
      />

      <form
        onSubmit={(event) => {
          void handleSubmit(event);
        }}
        className="flex flex-col gap-4"
      >
        {error && (
          <AuthAlert>
            <p>{error}</p>
          </AuthAlert>
        )}

        <AuthInput
          id="access-code"
          type="text"
          label="Access code"
          placeholder="Enter code"
          value={code}
          onChange={(e) => {
            setCode(e.target.value);
            if (error) {
              setError(null);
            }
          }}
          required
          autoFocus
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          disabled={submitting}
        />

        <AuthSubmitButton
          aria-label={submitting ? "Checking" : "Unlock"}
          disabled={submitting}
          isLoading={submitting}
          loadingLabel="Checking"
        >
          Unlock
        </AuthSubmitButton>
      </form>
    </FocusShell>
  );
}
