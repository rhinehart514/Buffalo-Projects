"use client";

import { useEffect, useState } from "react";
import { z } from "zod";

import instrument from "./Instrument.module.css";
import c from "./OrganizationClaim.module.css";

import { EmailDoorField } from "@/emailDoor/EmailDoorField";
import { clientRequest } from "@/lib/http/clientRequest";
import { cn } from "@/lib/utils";
import {
  claimOutcomeLine,
  claimOutcomesSchema,
  type ClaimOutcome,
} from "@/organizations/claimOutcomes";
import { watchSignedIn } from "@/presence/clientAuth";

const statusSchema = z.object({
  status: z.enum([
    "available",
    "pending",
    "approved",
    "rejected",
    "withdrawn",
    "unavailable",
  ]),
});
type ClaimStatus = z.infer<typeof statusSchema>["status"];

/** What a signed-in reader already asked of this page, if anything. */
function useOwnClaim(organizationId: string): ClaimStatus | null {
  const [signedIn, setSignedIn] = useState(false);
  useEffect(() => watchSignedIn((user) => setSignedIn(Boolean(user))), []);
  const [status, setStatus] = useState<ClaimStatus | null>(null);
  useEffect(() => {
    if (!signedIn) {
      setStatus(null);
      return undefined;
    }
    let live = true;
    clientRequest<unknown>(
      `/api/organizations/${encodeURIComponent(organizationId)}/claim`,
      { cache: "no-store" },
    )
      .then((body) => {
        const parsed = statusSchema.safeParse(body);
        if (live && parsed.success) {
          setStatus(parsed.data.status);
        }
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [signedIn, organizationId]);
  return status;
}

/**
 * "Is this <Organization>?" on a page nobody keeps yet. A work email is the
 * whole way in (the email door): one on the Organization's own website domain
 * takes the page as soon as its link is opened; any other is reviewed. The
 * person always learns which, here and in their Team.
 */
export function ClaimPrompt({
  organizationId,
  slug,
  name,
  domain,
  listings,
}: {
  organizationId: string;
  slug: string;
  name: string;
  /** The Organization's own website domain, when we know it. */
  domain: string | null;
  /** How many public listings the page is built from. */
  listings: number;
}) {
  const own = useOwnClaim(organizationId);
  const headingId = `claim-${slug}`;
  const page = `/organizations/${encodeURIComponent(slug)}`;
  const built =
    listings > 0
      ? `Built from ${listings.toLocaleString("en-US")} public ${listings === 1 ? "listing" : "listings"}. `
      : "";
  return (
    <section
      data-instrument=""
      id="claim"
      aria-labelledby={headingId}
      className={cn(instrument["screen"], c["prompt"])}
    >
      <h2 id={headingId} className={c["title"]}>
        Is this {name}?
      </h2>
      {own === "pending" ? (
        <p className={c["body"]} role="status">
          You asked to keep this page. A person is checking it, usually within a
          day; the answer shows here and in your Team.
        </p>
      ) : own === "rejected" ? (
        <p className={c["body"]} role="status">
          We couldn’t confirm you keep this page.{" "}
          {domain
            ? `An @${domain} email takes it over at once.`
            : "Try again with your work email."}
        </p>
      ) : (
        <p className={c["body"]}>
          {built}
          {name} hasn’t confirmed it yet.{" "}
          {domain
            ? `Anyone with an @${domain} email can take it over right away; anyone else is reviewed by a person.`
            : "Use your work email and a person reviews it, usually within a day."}
        </p>
      )}
      {own === "pending" ? null : (
        <>
          <p className={c["label"]} aria-hidden="true">
            Your work email
          </p>
          <EmailDoorField
            startOpen
            className={c["door"]}
            intent={{ kind: "organizationClaim", payload: { organizationId } }}
            returnTo={page}
            defaultEmail=""
            sentNote={`Open it to finish. ${domain ? `An @${domain} address takes the page at once; any other` : "Your request"} goes to review, and you'll see the answer on this page.`}
          />
        </>
      )}
    </section>
  );
}

/**
 * The pages a person asked to keep and what came of each, at the top of
 * their Team. Nothing when they never asked.
 */
export function ClaimOutcomes() {
  const [claims, setClaims] = useState<readonly ClaimOutcome[]>([]);
  useEffect(() => {
    let live = true;
    clientRequest<unknown>("/api/organizations/claims", { cache: "no-store" })
      .then((body) => {
        const parsed = claimOutcomesSchema.safeParse(body);
        if (live && parsed.success) {
          setClaims(parsed.data.claims);
        }
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, []);
  if (claims.length === 0) {
    return null;
  }
  return (
    <section className={c["outcomes"]} aria-labelledby="claim-outcomes">
      <h2 id="claim-outcomes" className={c["outcomesTitle"]}>
        Pages you asked to keep
      </h2>
      <ul className={c["outcomeRows"]}>
        {claims.map((claim) => (
          <li key={claim.pageHref} className={c["outcome"]}>
            <a className={c["outcomeName"]} href={claim.pageHref}>
              {claim.organizationName}
            </a>
            <span className={c["outcomeWord"]} data-status={claim.status}>
              {claim.status === "pending"
                ? "being checked"
                : claim.status === "approved"
                  ? "yours"
                  : claim.status === "rejected"
                    ? "not confirmed"
                    : "withdrawn"}
            </span>
            <p className={c["outcomeLine"]}>{claimOutcomeLine(claim)}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
