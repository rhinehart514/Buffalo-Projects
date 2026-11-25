import Link from "next/link";

import { OwnCredits } from "@/profile/public/components/OwnCredits";
import styles from "@/profile/public/record/Record.module.css";
import { withProfileToken } from "@/profile/public/sharing";
import type { PublicEngagementCredit } from "@/projectEngagements/contracts";

const MAX_SHOWN = 6;

function creditedOn(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? ""
    : date.toLocaleDateString("en-US", {
        month: "short",
        year: "numeric",
        timeZone: "America/New_York",
      });
}

/**
 * Who put their name on this person's work, an Organization or another
 * person: "Built for", "Made with", "Supported by", "Used by", "Confirmed
 * by". Each line is one statement with two signers, there only because both
 * sides agreed to show it. The page's owner also sees what is still waiting
 * for the other side's word (`OwnCredits`); nobody else does.
 */
export function CreditsTile({
  credits,
  token,
  headingLevel = 2,
  handle,
}: {
  credits: readonly PublicEngagementCredit[];
  token?: string;
  headingLevel?: 2 | 3;
  /** The page's handle, so its owner can see and answer their own credits. */
  handle?: string;
}) {
  if (credits.length === 0) {
    return handle ? <OwnCredits handle={handle} fallback={null} /> : null;
  }
  const Heading = headingLevel === 3 ? "h3" : "h2";
  const shown = credits.slice(0, MAX_SHOWN);
  const more = credits.length - shown.length;
  const list = (
    <section className={styles["plate"]} aria-label="Worked with">
      <div className={styles["plateHead"]}>
        <Heading className={styles["plateTitle"]}>Worked with</Heading>
        <p className={styles["plateNote"]}>Shown once both sides confirm</p>
      </div>
      <ul className={styles["statements"]}>
        {shown.map((credit) => (
          <li key={credit.id} className={styles["row"]}>
            <p className={styles["rowName"]}>
              {credit.label}{" "}
              {credit.party.path ? (
                <Link href={credit.party.path}>{credit.party.name}</Link>
              ) : (
                credit.party.name
              )}
            </p>
            <p className={styles["rowLine"]}>
              {credit.projectPath ? (
                <Link href={withProfileToken(credit.projectPath, token)}>
                  {credit.projectTitle}
                </Link>
              ) : (
                credit.projectTitle
              )}
            </p>
            <p className={styles["rowLine"]}>
              <span className={styles["word"]} data-tone="good">
                Confirmed by {credit.party.name}
              </span>
              {creditedOn(credit.creditedAt)
                ? ` ${creditedOn(credit.creditedAt)}`
                : null}
            </p>
          </li>
        ))}
      </ul>
      {more > 0 ? (
        <p className={styles["quiet"]}>{more} more on project pages</p>
      ) : null}
    </section>
  );
  return handle ? <OwnCredits handle={handle} fallback={list} /> : list;
}
