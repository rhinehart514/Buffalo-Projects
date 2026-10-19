"use client";

import { useId, useState, type FormEvent } from "react";

import { AlertsRequestError, requestEmailAlert } from "./client";
import { ALERT_LAYERS, type AlertLayer } from "./contracts";

import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import type { PublicMapLayer } from "@/map/types";

type Frequency = "daily" | "weekly";

type FormState =
  | { status: "idle" | "sending" }
  | { status: "sent"; email: string }
  /** `off`: the server has email-only alerts switched off (503). */
  | { status: "error"; message: string; off: boolean };

const FREQUENCIES = [
  { value: "weekly", label: "Weekly" },
  { value: "daily", label: "Daily" },
] as const;

/**
 * Email-only alerts for people without an account. Double opt-in: this asks
 * for a confirmation email, and nothing else is sent until its link is
 * clicked.
 */
export function EmailAlertForm({
  query,
  layers,
  onSignIn,
  request = requestEmailAlert,
}: {
  query: string;
  layers: readonly PublicMapLayer[];
  /** The account route: sign in and save the search to Settings. */
  onSignIn: () => void;
  request?: typeof requestEmailAlert;
}) {
  const id = useId();
  const [email, setEmail] = useState("");
  const [website, setWebsite] = useState("");
  const [frequency, setFrequency] = useState<Frequency>("weekly");
  const [state, setState] = useState<FormState>({ status: "idle" });

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const selected = layers.filter((layer): layer is AlertLayer =>
      (ALERT_LAYERS as readonly string[]).includes(layer),
    );
    const address = email.trim();
    setState({ status: "sending" });
    try {
      await request({
        email: address,
        query: query.trim(),
        layers: selected.length ? selected : [...ALERT_LAYERS],
        frequency,
        website,
      });
      setState({ status: "sent", email: address });
    } catch (error) {
      setState({
        status: "error",
        message:
          error instanceof Error
            ? error.message
            : "Could not send the confirmation email. Try again.",
        off: error instanceof AlertsRequestError && error.status === 503,
      });
    }
  }

  if (state.status === "sent") {
    return (
      <p role="status" className="text-sm text-foreground-secondary">
        {`Check ${state.email} for a confirmation link. Alerts start only after you click it. Nothing else is sent until then.`}
      </p>
    );
  }

  return (
    <form
      className="flex w-full flex-col items-stretch gap-2"
      onSubmit={(event) => void submit(event)}
    >
      <div className="flex flex-wrap items-center gap-2">
        <Input
          id={`${id}-email`}
          type="email"
          name="email"
          required
          autoComplete="email"
          inputMode="email"
          placeholder="you@example.com"
          aria-label="Email address"
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          className="min-w-0 flex-1 basis-48"
        />
        <Button
          type="submit"
          variant="primary"
          size="sm"
          disabled={state.status === "sending"}
        >
          {state.status === "sending" ? "Sending…" : "Email me"}
        </Button>
      </div>
      <SegmentedControl
        label="How often"
        options={FREQUENCIES}
        value={frequency}
        onValueChange={setFrequency}
        className="max-w-56"
      />
      {/* Hidden from people and assistive tech; bots fill it in. */}
      <input
        data-native-control="honeypot"
        type="text"
        name="website"
        tabIndex={-1}
        autoComplete="off"
        aria-hidden
        value={website}
        onChange={(event) => setWebsite(event.target.value)}
        className="sr-only"
      />
      <p role="status" className="text-xs text-foreground-secondary">
        {state.status === "error"
          ? state.message
          : "We email a link to confirm first. No account needed."}
      </p>
      <Button
        type="button"
        variant="link"
        size="sm"
        onClick={onSignIn}
        className="self-start text-xs text-primary underline"
      >
        {state.status === "error" && state.off
          ? "Sign in to save this search"
          : "Have an account? Sign in instead"}
      </Button>
    </form>
  );
}
