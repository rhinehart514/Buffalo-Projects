import { Link } from "next-view-transitions";

import { BentoTile } from "@/components/composition/Bento";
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

/** Public Project paths gain the profile token so link-only profiles stay readable. */
function projectHref(path: string, token?: string): string {
  return token ? `${path}?token=${encodeURIComponent(token)}` : path;
}

/**
 * Organizations that put their name on this person's work: "Built for",
 * "Supported by", "Used by", "Confirmed by". Each line exists only because
 * both the builder and the Organization agreed to show it.
 */
export function OrganizationCreditsTile({
  credits,
  token,
  headingLevel = 2,
}: {
  credits: readonly PublicEngagementCredit[];
  token?: string;
  headingLevel?: 2 | 3;
}) {
  if (credits.length === 0) {
    return null;
  }
  const Heading = headingLevel === 3 ? "h3" : "h2";
  const shown = credits.slice(0, MAX_SHOWN);
  const more = credits.length - shown.length;
  return (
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
                  href={projectHref(credit.projectPath, token)}
                  className="underline-offset-2 hover:underline focus-blue"
                >
                  {credit.projectTitle}
                </Link>
              ) : (
                credit.projectTitle
              )}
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
}
