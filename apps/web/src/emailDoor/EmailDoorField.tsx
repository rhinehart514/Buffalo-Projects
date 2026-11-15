"use client";

// The one interaction for getting in, used wherever a signed-out person acts:
// a role or event page, the alerts bell, cohort and vision forms, the You
// menu, /signin and /join. Stub with the final props; the door owner builds
// the real interaction (see the design brief in the branch's PR notes).

import { useState } from "react";

import { requestDoor } from "./client";
import type { DoorIntent } from "./contracts";

export interface EmailDoorFieldProps {
  /** What finishing the link does, beyond signing in. */
  intent?: DoorIntent;
  /** Where the person lands after opening the link. Defaults to this page. */
  returnTo?: string;
  /** The action in the person's words, e.g. "Ask if it's still open". */
  actionLabel?: string;
  /** One line under the sent state naming what happens next. */
  sentNote?: string;
  /** Start closed as a single action that opens into the field (default) or open. */
  startOpen?: boolean;
  /** Fired once the link is sent, with the address. */
  onSent?: (email: string) => void;
  className?: string;
}

export function EmailDoorField({
  intent,
  returnTo,
  actionLabel = "Continue with email",
  sentNote,
  onSent,
  className,
}: EmailDoorFieldProps) {
  const [email, setEmail] = useState("");
  const [sentTo, setSentTo] = useState<string | null>(null);
  if (sentTo) {
    return (
      <p className={className}>
        Link sent to {sentTo}. {sentNote}
      </p>
    );
  }
  return (
    <form
      className={className}
      onSubmit={async (event) => {
        event.preventDefault();
        const result = await requestDoor({ email, intent, returnTo });
        if (result.status === "sent") {
          setSentTo(result.email);
          onSent?.(result.email);
        }
      }}
    >
      <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
      <button type="submit">{actionLabel}</button>
    </form>
  );
}
