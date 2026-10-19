import { Link } from "next-view-transitions";

import { BentoTile } from "@/components/composition/Bento";
import { longDate } from "@/incubator/night";
import { linkLabel, type ProfileShip } from "@/shipped/shipLog";

const MAX_SHOWN = 8;

/**
 * What this person put up on the ship log, newest first. Each line is there
 * because they ticked "show it on my profile" when they posted it.
 */
export function ShippedTile({
  ships,
  headingLevel = 2,
}: {
  ships: readonly ProfileShip[];
  headingLevel?: 2 | 3;
}) {
  if (ships.length === 0) {
    return null;
  }
  const Heading = headingLevel === 3 ? "h3" : "h2";
  const shown = ships.slice(0, MAX_SHOWN);
  const weeks = new Set(ships.map((ship) => ship.week)).size;
  return (
    <BentoTile span={2} className="self-start">
      <div className="flex items-baseline justify-between gap-4">
        <Heading className="text-sm font-medium text-foreground">
          Shipped
        </Heading>
        <span className="text-xs tabular-nums text-foreground-secondary">
          {weeks} {weeks === 1 ? "week" : "weeks"}
        </span>
      </div>
      <ol className="mt-3 flex flex-col gap-3">
        {shown.map((ship) => (
          <li key={ship.id} className="text-[13px] leading-6">
            <p className="text-foreground">
              {ship.link ? (
                <a
                  href={ship.link}
                  target="_blank"
                  rel="nofollow ugc noopener noreferrer"
                  className="font-medium underline-offset-2 hover:underline focus-blue"
                >
                  {ship.what}
                </a>
              ) : (
                ship.what
              )}
            </p>
            <p className="text-xs text-foreground-secondary">
              Week of {longDate(ship.week)}
              {ship.link ? ` · ${linkLabel(ship.link)}` : ""}
              {ship.feedbackCount > 0
                ? ` · ${ship.feedbackCount} ${ship.feedbackCount === 1 ? "reply" : "replies"}`
                : ""}
            </p>
          </li>
        ))}
      </ol>
      <Link
        href="/shipped"
        className="mt-4 inline-block text-xs text-foreground-secondary underline-offset-2 hover:underline focus-blue"
      >
        The ship log <span aria-hidden="true">→</span>
      </Link>
    </BentoTile>
  );
}
