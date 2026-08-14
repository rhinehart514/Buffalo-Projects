"use client";

import { useState } from "react";

import type { SpecimenState } from "./model";

import { Button, Checkbox, Input } from "@/components/ui";

export function InterestSignal({
  heading,
  introduction,
  state,
}: {
  heading: string;
  introduction: string;
  state: SpecimenState;
}) {
  const [email, setEmail] = useState("");
  const [consent, setConsent] = useState(state === "selected");
  const [saved, setSaved] = useState(state === "saved" || state === "success");
  const disabled = state === "disabled";

  if (saved) {
    return (
      <div data-slot="interest-signal" className="grid gap-6">
        <div role="status" className="border-l-4 border-success pl-5">
          <p className="font-[family-name:var(--font-geist-mono)] text-[10px] font-semibold uppercase tracking-[0.08em] text-success">
            Interest saved
          </p>
          <h2 className="mt-3 text-3xl font-semibold tracking-[-0.04em]">
            We’ll email you when dates are ready.
          </h2>
          <p className="mt-3 max-w-[48ch] text-[13px] leading-6 text-foreground-secondary">
            No account was created, no seat was promised, and nothing was made
            public.
          </p>
        </div>
        <label className="grid gap-2 border-t border-border pt-5 text-sm">
          <span className="font-medium">
            Optional: what are you working on?
          </span>
          <textarea
            className="min-h-24 border border-border bg-transparent p-3 outline-none focus:border-success"
            placeholder="A rough idea is enough."
          />
        </label>
      </div>
    );
  }

  return (
    <form
      data-slot="interest-signal"
      className="grid gap-7"
      onSubmit={(event) => {
        event.preventDefault();
        if (email && consent) {
          setSaved(true);
        }
      }}
    >
      <div>
        <p className="font-[family-name:var(--font-geist-mono)] text-[10px] font-semibold uppercase tracking-[0.08em] text-foreground-secondary">
          Planned free room · 469 Franklin
        </p>
        <h2 className="mt-4 max-w-[13ch] text-[clamp(2.4rem,6vw,5.4rem)] font-semibold leading-[0.94] tracking-[-0.06em]">
          {heading}
        </h2>
        <p className="mt-5 max-w-[54ch] text-[13px] leading-6 text-foreground-secondary">
          {introduction}
        </p>
        {state === "empty" ? (
          <p className="mt-4 border-l-2 border-success pl-3 text-sm">
            No dates are announced and no cohort is active. Registering only
            asks us to send an update when that changes.
          </p>
        ) : null}
      </div>

      {state === "unavailable" ? (
        <p className="border-y border-border py-4 text-sm">
          Interest registration is temporarily unavailable. Your information has
          not been saved.
        </p>
      ) : (
        <div className="grid gap-4">
          <Input
            type="email"
            label="Email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
            disabled={disabled}
            autoComplete="email"
            className="rounded-none border-x-0 border-t-0 bg-transparent px-0 shadow-none"
            error={
              state === "error" ? "Enter a valid email address." : undefined
            }
          />
          <Checkbox
            checked={consent}
            onCheckedChange={setConsent}
            disabled={disabled}
            label="Email me when dates are ready"
            description="Only Buffalo Projects cohort updates. Unsubscribe at any time."
          />
          <Button
            type="submit"
            disabled={!email || !consent || state === "loading" || disabled}
            isLoading={state === "loading"}
            className="w-fit rounded-none bg-success text-white"
          >
            Register interest
          </Button>
        </div>
      )}
    </form>
  );
}
