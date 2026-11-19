"use client";

import { useCallback, useEffect, useId, useState } from "react";
import { z } from "zod";

import instrument from "./Instrument.module.css";
import { person } from "./modelShared";
import { problemWords } from "./OfferingEditor";
import { useOrganizationTeam } from "./OrganizationTeam";
import t from "./OrganizationTeam.module.css";

import { say } from "@/components/patterns/Say/say";
import { Button } from "@/components/ui/Button";
import { Face } from "@/components/ui/Face";
import { clientRequest } from "@/lib/http/clientRequest";
import { cn } from "@/lib/utils";
import {
  organizationCreditViewSchema,
  type OrganizationCreditCommand,
  type OrganizationCreditView,
} from "@/projectEngagements/contracts";

const DAY = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  timeZone: "America/New_York",
});
const day = (iso: string) => DAY.format(new Date(iso));

const creditsSchema = z.object({
  credits: z.array(organizationCreditViewSchema),
});

/**
 * Builders who say they worked with an Organization, answered by its team on
 * its page: Decline or Confirm each, and take back a credit both signed.
 * A confirmed credit shows on the Organization page and on the builder's
 * page; one either side takes back leaves both. Visitors see none of this.
 */
export function TeamCredits() {
  const team = useOrganizationTeam();
  const [credits, setCredits] = useState<readonly OrganizationCreditView[]>([]);
  const [working, setWorking] = useState<string | null>(null);
  const waitingId = useId();
  const confirmedId = useId();
  const organizationId = team?.organizationId ?? null;
  const read = useCallback(async () => {
    if (!organizationId) {
      return;
    }
    try {
      const body = creditsSchema.parse(
        await clientRequest<unknown>(
          `/api/organizations/${encodeURIComponent(organizationId)}/credits`,
          { cache: "no-store" },
        ),
      );
      setCredits(body.credits);
    } catch {
      // Credits are additive: the page reads the same without them.
      setCredits([]);
    }
  }, [organizationId]);
  useEffect(() => {
    void read();
  }, [read]);

  if (!team) {
    return null;
  }
  const waiting = credits.filter((credit) => credit.state === "waiting");
  const confirmed = credits.filter((credit) => credit.state === "confirmed");
  if (credits.length === 0) {
    return null;
  }
  const act = async (
    credit: OrganizationCreditView,
    action: OrganizationCreditCommand["action"],
  ) => {
    setWorking(credit.id);
    try {
      await clientRequest<unknown>(
        `/api/organizations/${encodeURIComponent(team.organizationId)}/credits`,
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({
            action,
            id: credit.id,
            expectedRevision: credit.revision,
          } satisfies OrganizationCreditCommand),
        },
      );
      say({
        irreversible: true,
        text:
          action === "confirm"
            ? `Confirmed. ${credit.builder.name}’s credit shows on both pages.`
            : action === "decline"
              ? `Declined. Nothing shows for ${credit.projectTitle}.`
              : `Taken back. It no longer shows on either page.`,
      });
      await read();
    } catch (failure) {
      say({
        irreversible: true,
        text: problemWords(
          failure instanceof Error ? failure : String(failure),
        ),
        keep: true,
      });
    } finally {
      setWorking(null);
    }
  };

  return (
    <>
      {waiting.length > 0 ? (
        <section
          data-instrument=""
          aria-labelledby={waitingId}
          className={cn(instrument["screen"], t["layer"], t["plate"])}
        >
          <div className={t["plateHead"]}>
            <h2 id={waitingId} className={t["plateTitle"]}>
              {waiting.length === 1
                ? "1 builder says they worked with you"
                : `${waiting.length} builders say they worked with you`}
            </h2>
            <p className={t["plateNote"]}>
              Confirm puts it on both pages, signed by you
            </p>
          </div>
          <ul className={t["rows"]}>
            {waiting.map((credit) => (
              <li key={credit.id} className={cn(t["row"], t["creditRow"])}>
                <Face
                  person={person(credit.builder.name, undefined)}
                  size={28}
                />
                <div className={t["rowText"]}>
                  <p className={t["rowName"]}>
                    {credit.builder.name} says they worked with you on{" "}
                    {credit.projectTitle}
                  </p>
                  {credit.message ? (
                    <p className={t["rowFacts"]}>“{credit.message}”</p>
                  ) : null}
                  <p className={t["rowSource"]}>
                    Asked {day(credit.askedAt)} · in their words
                  </p>
                </div>
                <div className={t["rowMoves"]}>
                  <Button
                    variant="ghost"
                    disabled={working === credit.id}
                    aria-label={`Decline ${credit.builder.name}’s credit for ${credit.projectTitle}`}
                    onClick={() => void act(credit, "decline")}
                  >
                    Decline
                  </Button>
                  <Button
                    variant="move-quiet"
                    working={working === credit.id ? "Saving" : undefined}
                    aria-label={`Confirm ${credit.builder.name}’s credit for ${credit.projectTitle}`}
                    onClick={() => void act(credit, "confirm")}
                  >
                    Confirm
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      {confirmed.length > 0 ? (
        <section
          data-instrument=""
          aria-labelledby={confirmedId}
          className={cn(instrument["screen"], t["layer"], t["plate"])}
        >
          <div className={t["plateHead"]}>
            <h2 id={confirmedId} className={t["plateTitle"]}>
              Confirmed credits
            </h2>
            <p className={t["plateNote"]}>
              Taking one back removes it from both pages
            </p>
          </div>
          <ul className={t["rows"]}>
            {confirmed.map((credit) => (
              <li key={credit.id} className={cn(t["row"], t["creditRow"])}>
                <Face
                  person={person(credit.builder.name, undefined)}
                  size={28}
                />
                <div className={t["rowText"]}>
                  <p className={t["rowName"]}>
                    {credit.builder.name} · {credit.projectTitle}
                  </p>
                  <p className={t["rowSource"]}>
                    Said by {credit.builder.name} ·{" "}
                    <span className={t["confirmed"]}>Confirmed by you</span>
                    {credit.confirmedAt ? ` · ${day(credit.confirmedAt)}` : ""}
                  </p>
                </div>
                <div className={t["rowMoves"]}>
                  <Button
                    variant="move-quiet"
                    size="sm"
                    working={working === credit.id ? "Saving" : undefined}
                    aria-label={`Take back the credit for ${credit.projectTitle}`}
                    onClick={() => void act(credit, "withdraw")}
                  >
                    Take back
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </>
  );
}
