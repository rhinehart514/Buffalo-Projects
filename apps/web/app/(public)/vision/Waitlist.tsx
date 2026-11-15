"use client";

import { useState } from "react";

import styles from "./BuildSeason.module.css";

import { EmailDoorField } from "@/emailDoor/EmailDoorField";

export type Role = "builder" | "organization";

/**
 * The one-line sign-up in the hero bar, for people; organizations scroll.
 * One address, one link: opening it signs the person in and puts them on the
 * list, so there is nothing to tick and no password.
 */
export function BarSignup() {
  return (
    <EmailDoorField
      className={styles["barDoor"]}
      actionLabel="Get updates"
      intent={{ kind: "buildSeason", payload: { role: "builder" } }}
      sentNote="Open the link and you’re on the list. We’ll email you when something ships."
    />
  );
}

/** The full sign-up at the end of the page, for a person or an organization. */
export function ListSignup() {
  const [role, setRole] = useState<Role>("builder");
  return (
    <div className={styles["listForm"]}>
      <div className={styles["roles"]} role="radiogroup" aria-label="I am">
        {(
          [
            ["builder", "For me"],
            ["organization", "For my organization"],
          ] as const
        ).map(([value, text]) => (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={role === value}
            className={styles["role"]}
            onClick={() => setRole(value)}
          >
            {text}
          </button>
        ))}
      </div>
      <EmailDoorField
        className={styles["listRow"]}
        actionLabel="Get updates"
        intent={{ kind: "buildSeason", payload: { role } }}
        sentNote={
          role === "builder"
            ? "Open the link and you’re on the list. We’ll email you when the next piece ships."
            : "Open the link and your organization is on the list. We’ll email you when the next report is out."
        }
      />
      <p className={styles["fine"]}>
        We&rsquo;ll only email you about what Buffalo Projects ships next.
      </p>
    </div>
  );
}
