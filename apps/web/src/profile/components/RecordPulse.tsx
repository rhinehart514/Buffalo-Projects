import { Link } from "next-view-transitions";

import { StatusGlyph } from "@/components/ui/StatusGlyph";
import type { PersonPulse } from "@/record/personPulse";

/** What a person is working on now, from their featured public project. */
export interface PulseBuilding {
  readonly title: string;
  readonly claim: string | null;
  readonly ask: string | null;
  readonly href: string;
}

const MAX_NAMES = 2;

/** "Looking for a mentor" and "a mentor" both read after the label "Looking for". */
function askText(ask: string): string {
  return ask
    .replace(/^(?:i['’]m\s+)?(?:looking|searching)\s+for\s+/iu, "")
    .trim();
}

function names(values: readonly string[]): string {
  const shown = values.slice(0, MAX_NAMES);
  const more = values.length - shown.length;
  const list =
    shown.length === 2 ? `${shown[0]} and ${shown[1]}` : (shown[0] ?? "");
  return more > 0 ? `${shown.join(", ")} and ${more} more` : list;
}

/**
 * The first screen of a person's page, as sentences: what they are building,
 * what they are looking for, how recent the newest public evidence is, and
 * who else stands behind it. Every line is computed from public evidence;
 * none is typed filler, and age is shown at every age.
 */
export function RecordPulse({
  pulse,
  building,
  updateCount = 0,
}: {
  pulse: PersonPulse;
  building: PulseBuilding | null;
  /** Public updates in all, so one recent push reads differently from a habit. */
  updateCount?: number;
}) {
  const newest = pulse.events[0];
  const { freshness } = pulse;
  const hasEvidence = pulse.newestAt !== null;
  const backed = pulse.people.length > 0 || pulse.organizations.length > 0;
  if (!building && !hasEvidence) {
    return null;
  }
  return (
    <div className="mt-6 flex max-w-[62ch] flex-col gap-2 text-base leading-7 text-foreground-secondary [text-wrap:pretty]">
      {building ? (
        <p>
          <Link
            href={building.href}
            className="font-semibold text-foreground underline-offset-2 hover:underline focus-blue"
          >
            Building {building.title}.
          </Link>
          {building.claim ? ` ${building.claim}` : null}
        </p>
      ) : null}
      {building?.ask ? (
        <p>
          <span className="font-semibold text-foreground">Looking for</span>{" "}
          {askText(building.ask)}
        </p>
      ) : null}
      {freshness && newest ? (
        <p className="flex items-baseline gap-2 text-sm">
          {freshness.tone === "live" ? (
            <StatusGlyph status="live" size="sm" />
          ) : null}
          <span>
            Last public activity: {newest.label}, {freshness.ago}.
            {updateCount > 1 ? ` ${updateCount} public updates in all.` : ""}
            {freshness.tone === "stale" ? " This may be out of date." : ""}
          </span>
        </p>
      ) : null}
      {hasEvidence ? (
        <p className="text-sm">
          {backed ? (
            <>
              {pulse.people.length > 0
                ? `Vouched for by ${names(pulse.people.map((person) => (person.role ? `${person.name} (${person.role})` : person.name)))}. `
                : null}
              {pulse.organizations.length > 0 ? (
                <>
                  Credited by{" "}
                  {pulse.organizations.map((organization, index) => (
                    <span key={organization.slug ?? organization.name}>
                      {index > 0 ? ", " : null}
                      {organization.slug ? (
                        <Link
                          href={`/organizations/${encodeURIComponent(organization.slug)}`}
                          className="font-medium text-foreground underline-offset-2 hover:underline focus-blue"
                        >
                          {organization.name}
                        </Link>
                      ) : (
                        organization.name
                      )}
                    </span>
                  ))}
                  .
                </>
              ) : null}
            </>
          ) : (
            "Self-reported so far: no vouches or organization credits yet."
          )}
        </p>
      ) : null}
    </div>
  );
}
