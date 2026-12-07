import {
  DetailProperties,
  DetailProperty,
  DetailWord,
} from "@/components/patterns/Detail";
import { OwnCredits } from "@/profile/public/components/OwnCredits";
import { PartyName } from "@/profile/public/components/PartyName";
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
  handle,
}: {
  credits: readonly PublicEngagementCredit[];
  /** The page's handle, so its owner can see and answer their own credits. */
  handle?: string;
}) {
  if (credits.length === 0) {
    return handle ? <OwnCredits handle={handle} fallback={null} /> : null;
  }
  const shown = credits.slice(0, MAX_SHOWN);
  const more = credits.length - shown.length;
  const list = (
    <DetailProperties title="Worked with">
      {shown.map((credit) => (
        <DetailProperty key={credit.id} label={credit.label}>
          <PartyName
            kind={credit.party.kind}
            name={credit.party.name}
            path={credit.party.path}
          />
          <DetailWord tone="quiet">{credit.projectTitle}</DetailWord>
          <DetailWord tone="good">
            Confirmed by {credit.party.name}
            {creditedOn(credit.creditedAt)
              ? ` ${creditedOn(credit.creditedAt)}`
              : ""}
          </DetailWord>
        </DetailProperty>
      ))}
      {more > 0 ? (
        <DetailProperty label="More">{more} on project pages</DetailProperty>
      ) : null}
    </DetailProperties>
  );
  return handle ? <OwnCredits handle={handle} fallback={list} /> : list;
}
