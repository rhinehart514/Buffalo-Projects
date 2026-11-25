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
  engagementViewSchema,
  type EngagementView,
  type OrganizationEngagementCommand,
} from "@/projectEngagements/contracts";
import { isPubliclyCredited } from "@/projectEngagements/core";

const DAY = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  timeZone: "America/New_York",
});
const day = (iso: string) => DAY.format(new Date(iso));

const engagementsSchema = z.object({
  engagements: z.array(engagementViewSchema),
});

/**
 * Builders who say they worked with an Organization, answered by its team on
 * its page: Decline or Confirm each, and take back a credit both signed.
 * A confirmed credit shows on the Organization page and on the builder's
 * page; one either side takes back leaves both. Visitors see none of this.
 */
export function TeamCredits() {
  const team = useOrganizationTeam();
  const [credits, setCredits] = useState<readonly EngagementView[]>([]);
  const [working, setWorking] = useState<string | null>(null);
  const waitingId = useId();
  const confirmedId = useId();
  const organizationId = team?.organizationId ?? null;
  const read = useCallback(async () => {
    if (!organizationId) {
      return;
    }
    try {
      const body = engagementsSchema.parse(
        await clientRequest<unknown>(
          `/api/organizations/${encodeURIComponent(organizationId)}/engagements`,
          { cache: "no-store" },
        ),
      );
      setCredits(body.engagements);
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
  const waiting = credits.filter(
    (credit) =>
      credit.state === "proposed" && credit.proposal.side === "project",
  );
  const confirmed = credits.filter(isPubliclyCredited);
  if (waiting.length + confirmed.length === 0) {
    return null;
  }
  const act = async (
    credit: EngagementView,
    action: "confirm" | "decline" | "withdraw",
  ) => {
    const command: OrganizationEngagementCommand =
      action === "withdraw"
        ? {
            action: "credit",
            id: credit.id,
            expectedRevision: credit.revision,
            show: false,
          }
        : action === "confirm"
          ? {
              action: "confirm",
              id: credit.id,
              expectedRevision: credit.revision,
              note: "",
              showCredit: true,
            }
          : {
              action: "decline",
              id: credit.id,
              expectedRevision: credit.revision,
              note: "",
            };
    setWorking(credit.id);
    try {
      await clientRequest<unknown>(
        `/api/organizations/${encodeURIComponent(team.organizationId)}/engagements`,
        {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(command),
        },
      );
      say({
        irreversible: true,
        text:
          action === "confirm"
            ? `Confirmed. ${credit.counterpart.name}’s credit shows on both pages.`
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
                  person={person(credit.counterpart.name, undefined)}
                  size={28}
                />
                <div className={t["rowText"]}>
                  <p className={t["rowName"]}>
                    {credit.counterpart.name} says they worked with you on{" "}
                    {credit.projectTitle}
                  </p>
                  {credit.proposal.message ? (
                    <p className={t["rowFacts"]}>“{credit.proposal.message}”</p>
                  ) : null}
                  <p className={t["rowSource"]}>
                    Asked {day(credit.proposal.at)} · in their words
                  </p>
                </div>
                <div className={t["rowMoves"]}>
                  <Button
                    variant="ghost"
                    disabled={working === credit.id}
                    aria-label={`Decline ${credit.counterpart.name}’s credit for ${credit.projectTitle}`}
                    onClick={() => void act(credit, "decline")}
                  >
                    Decline
                  </Button>
                  <Button
                    variant="move-quiet"
                    working={working === credit.id ? "Saving" : undefined}
                    aria-label={`Confirm ${credit.counterpart.name}’s credit for ${credit.projectTitle}`}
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
                  person={person(credit.counterpart.name, undefined)}
                  size={28}
                />
                <div className={t["rowText"]}>
                  <p className={t["rowName"]}>
                    {credit.counterpart.name} · {credit.projectTitle}
                  </p>
                  <p className={t["rowSource"]}>
                    Said by {credit.counterpart.name} ·{" "}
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
