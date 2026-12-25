"use client";

import { useEffect, useState } from "react";
import { z } from "zod";

import instrument from "./Instrument.module.css";
import c from "./OrganizationClaim.module.css";

import { Button } from "@/components/ui/Button";
import { doorIntent } from "@/emailDoor/contracts";
import { EmailDoorField } from "@/emailDoor/EmailDoorField";
import { organizationPath } from "@/lib/pagePaths";
import { cn } from "@/lib/utils";
import type { organizationClaimDoor } from "@/organizations/claimDoor";
import { watchSignedIn } from "@/services/http/clientAuth";
import { clientRequest } from "@/services/http/clientRequest";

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
function useOwnClaim(
  organizationId: string,
): [ClaimStatus | null, (status: ClaimStatus) => void] {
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
  return [status, setStatus];
}

/** "Withdraw request": the reader's own pending request is deleted. */
function WithdrawClaim({
  organizationId,
  onWithdrawn,
}: {
  organizationId: string;
  onWithdrawn: () => void;
}) {
  const [state, setState] = useState<"idle" | "pending" | "failed">("idle");
  async function withdraw() {
    setState("pending");
    try {
      await clientRequest<unknown>(
        `/api/organizations/${encodeURIComponent(organizationId)}/claim`,
        { method: "DELETE" },
      );
      onWithdrawn();
    } catch {
      setState("failed");
    }
  }
  return (
    <div className={c["withdraw"]}>
      <Button
        type="button"
        variant="secondary"
        size="sm"
        status={state === "pending" ? "pending" : undefined}
        onClick={() => void withdraw()}
      >
        Withdraw request
      </Button>
      {state === "failed" ? (
        <p className={c["withdrawProblem"]} role="alert">
          That didn’t go through. Nothing changed; try again.
        </p>
      ) : null}
    </div>
  );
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
  /** The domain whose addresses take the page at once; null when every claim is reviewed. */
  domain: string | null;
  /** How many public listings the page is built from. */
  listings: number;
}) {
  const [own, setOwn] = useOwnClaim(organizationId);
  const [withdrawn, setWithdrawn] = useState(false);
  const headingId = `claim-${slug}`;
  const page = organizationPath(slug);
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
        <>
          <p className={c["body"]} role="status">
            You asked to keep this page. A person is checking it, usually within
            a day; the answer shows here and in your Team.
          </p>
          <WithdrawClaim
            organizationId={organizationId}
            onWithdrawn={() => {
              setWithdrawn(true);
              setOwn("available");
            }}
          />
        </>
      ) : withdrawn ? (
        <p className={c["body"]} role="status">
          You withdrew your request, and we deleted it. Nothing changed on the
          page.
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
            intent={doorIntent<ReturnType<typeof organizationClaimDoor>>(
              "organizationClaim",
              { organizationId },
            )}
            returnTo={page}
            defaultEmail=""
            sentNote={`Open it to finish. ${domain ? `An @${domain} address takes the page at once; any other` : "Your request"} goes to review, and you'll see the answer on this page.`}
          />
        </>
      )}
    </section>
  );
}
