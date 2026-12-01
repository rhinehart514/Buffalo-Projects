"use client";

import { useState } from "react";

import { SegmentedControl } from "@/components/ui/SegmentedControl";
import { EmailDoorField } from "@/emailDoor/EmailDoorField";

type Role = "builder" | "organization";

const ROLES = [
  { value: "builder", label: "For me" },
  { value: "organization", label: "For my organization" },
] as const;

/**
 * One email when the next piece ships. Opening the emailed link puts the
 * address on the list, so there is nothing to tick and no password.
 */
export function UpdatesSignup() {
  const [role, setRole] = useState<Role>("builder");
  return (
    <div className="mt-5 grid max-w-120 gap-3">
      <SegmentedControl
        label="Who the updates are for"
        options={ROLES}
        value={role}
        onValueChange={setRole}
      />
      <EmailDoorField
        actionLabel="Get updates"
        intent={{ kind: "buildSeason", payload: { role } }}
        sentNote={
          role === "builder"
            ? "Open the link and you’re on the list. We’ll email you when the next piece ships."
            : "Open the link and your organization is on the list. We’ll email you when the next report is out."
        }
      />
      <p className="text-sm leading-6 text-[var(--bp-text-muted)]">
        We&rsquo;ll only email you about what Buffalo Projects ships next.
      </p>
    </div>
  );
}
