"use client";

import { useState } from "react";

import { alertDoorPayloadSchema } from "./alertDoorPayload";
import type { alertDoor } from "./doorIntent";
import { alertLayers } from "./searchIdentity";

import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { doorIntent } from "@/emailDoor/contracts";
import { EmailDoorField } from "@/emailDoor/EmailDoorField";
import type { PublicMapLayer } from "@/search/types";

type Frequency = "daily" | "weekly";

const FREQUENCIES = [
  { value: "weekly", label: "Weekly" },
  { value: "daily", label: "Daily" },
] as const;

/**
 * Email me new matches, for a visitor with no account yet. The email door:
 * one address, one link. Opening the link signs them in (making the account
 * if it is new) and saves this search to it, which is also the confirmation
 * that the inbox is theirs. Nothing is saved or sent before that.
 */
export function EmailAlertForm({
  query,
  layers,
}: {
  query: string;
  layers: readonly PublicMapLayer[];
}) {
  const [frequency, setFrequency] = useState<Frequency>("weekly");
  const words = query.trim();
  const searchable =
    alertDoorPayloadSchema.shape.query.safeParse(words).success;

  if (!searchable) {
    return (
      <p role="status" className="text-body text-ink-2">
        Search for a few words first, then we can email you new matches.
      </p>
    );
  }

  return (
    <div className="flex w-full flex-col items-stretch gap-3">
      <SegmentedControl
        label="How often"
        options={FREQUENCIES}
        value={frequency}
        onValueChange={setFrequency}
        className="max-w-56"
      />
      <EmailDoorField
        actionLabel="Email me"
        intent={doorIntent<typeof alertDoor>("alert", {
          query: words,
          layers: alertLayers(layers),
          frequency,
        })}
        sentNote={`Open the link and we’ll start emailing new matches for “${words}”, ${frequency === "daily" ? "daily" : "weekly"}. Nothing is sent before that.`}
      />
    </div>
  );
}
