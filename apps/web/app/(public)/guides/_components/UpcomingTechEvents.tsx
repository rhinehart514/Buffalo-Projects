import { Link } from "@/components/common/Link";
import type { UpcomingTechEvents as Upcoming } from "@/components/public/guides/guideDates";

/** The next few tech and AI events, read from the live calendar. */
export function UpcomingTechEvents({
  upcoming,
  heading = "Coming up in Buffalo",
}: {
  upcoming: Upcoming;
  heading?: string;
}) {
  return (
    <section>
      <h2 className="font-display text-title leading-snug tracking-display text-ink">
        {heading}
      </h2>
      {upcoming.rows.length ? (
        <>
          <p className="mt-4">
            The next {upcoming.rows.length} of {upcoming.count} upcoming tech
            and AI events on the Buffalo Projects calendar. Each host is the
            final word on its date, venue, and audience.
          </p>
          <ul className="mt-4 space-y-2">
            {upcoming.rows.map((row) => (
              <li key={row.id}>
                <Link className="underline" href={row.path}>
                  {row.name}
                </Link>
                , {row.dateLabel}
                {row.timeLabel ? `, ${row.timeLabel}` : ""}, {row.host}
              </li>
            ))}
          </ul>
          <p className="mt-4">
            <Link
              className="-my-1 inline-block py-1 underline"
              href="/events/topic/tech"
            >
              See all {upcoming.count} tech and AI events
            </Link>
          </p>
        </>
      ) : (
        <p className="mt-4">
          No tech or AI events are on the calendar right now. Check{" "}
          <Link className="underline" href="/events">
            the full events calendar
          </Link>{" "}
          for everything else.
        </p>
      )}
    </section>
  );
}
