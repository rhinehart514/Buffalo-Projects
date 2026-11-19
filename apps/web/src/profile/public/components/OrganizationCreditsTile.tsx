import { Link } from "next-view-transitions";

import { BentoTile } from "@/components/composition/Bento";
import { OwnCredits } from "@/profile/public/components/OwnCredits";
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
 * Organizations that put their name on this person's work: "Built for",
 * "Supported by", "Used by", "Confirmed by". Each line is one statement with
 * two signers, there only because both the builder and the Organization
 * agreed to show it. The page's owner also sees what is still waiting for an
 * Organization's word (`OwnCredits`); nobody else does.
 */
export function OrganizationCreditsTile({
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
    <BentoTile span={2} className="self-start">
      <Heading className="text-sm font-medium text-foreground">
        Organizations
      </Heading>
      <ul className="mt-3 flex flex-col gap-3">
        {shown.map((credit) => (
          <li key={credit.id} className="text-[13px] leading-6">
            <p className="text-foreground">
              {credit.label}{" "}
              {credit.organizationSlug ? (
                <Link
                  href={`/organizations/${encodeURIComponent(credit.organizationSlug)}`}
                  className="font-medium underline-offset-2 hover:underline focus-blue"
                >
                  {credit.organizationName}
                </Link>
              ) : (
                <span className="font-medium">{credit.organizationName}</span>
              )}
            </p>
            <p className="text-foreground-tertiary">
              {credit.projectPath ? (
                <Link
                  href={withProfileToken(credit.projectPath, token)}
                  className="underline-offset-2 hover:underline focus-blue"
                >
                  {credit.projectTitle}
                </Link>
              ) : (
                credit.projectTitle
              )}
            </p>
            <p className="text-foreground-tertiary">
              <span className="font-medium text-success">
                Confirmed by {credit.organizationName}
              </span>
              {creditedOn(credit.creditedAt)
                ? ` · ${creditedOn(credit.creditedAt)}`
                : null}
            </p>
          </li>
        ))}
      </ul>
      {more > 0 ? (
        <p className="mt-3 text-[12px] text-foreground-tertiary">
          {more} more on project pages
        </p>
      ) : null}
    </BentoTile>
  );
  return handle ? <OwnCredits handle={handle} fallback={list} /> : list;
}
