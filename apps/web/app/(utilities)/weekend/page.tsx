import type { Metadata } from "next";

import {
  hostSlugLookup,
  listMetadata,
  listStructuredData,
} from "../events/_components/topicData";

import { SendLink } from "@/components/common/SendLink";
import { Empty } from "@/components/patterns/Empty";
import {
  IndexGroup,
  IndexLinks,
  IndexNote,
  IndexPage,
  IndexRow,
} from "@/components/patterns/IndexPage";
import { Tag } from "@/components/ui/Tag";
import { admissionWord } from "@/events/eventLabels";
import { weekendRange } from "@/events/hubPages";
import { longDay, shortDay } from "@/events/pageText";
import { type EventReadContext, readEventContext } from "@/events/readContext";
import { toRow } from "@/events/topicPages";
import {
  aboutPick,
  MIN_WEEKEND_PICKS,
  WEEKEND_PATH,
  type WeekendPick,
  weekendPicks,
} from "@/events/weekendPicks";
import { readJobsSnapshot } from "@/jobs/jobsSnapshot";
import { counted } from "@/lib/counted";
import { serializeJsonLd } from "@/lib/jsonLd";
import { eventPath } from "@/lib/pagePaths";
import { metaDescription, pageTitle } from "@/lib/searchSnippet";
import { localWallMinutes } from "@/time/buffaloDate";

/** An hour, as /events: what's on changes with the day and the daily read. */
export const revalidate = 3600;

const TITLE = "This weekend in Buffalo";

function weekendDates({ today }: EventReadContext): string {
  const { from, sunday } = weekendRange(today);
  return from === sunday
    ? shortDay(sunday)
    : `${shortDay(from)} to ${shortDay(sunday)}`;
}

export async function generateMetadata(): Promise<Metadata> {
  const context = await readEventContext();
  const { days, count } = picksNow(context);
  const names = days
    .flatMap(({ picks }) => picks.slice(0, 2).map(({ name }) => name))
    .slice(0, 3);
  return listMetadata({
    title: pageTitle(`${TITLE}: ${weekendDates(context)}`),
    description: metaDescription(
      names.length > 0
        ? `${names.join(", ")} and more. ${counted(count, "thing")} worth going to, with times, places and each organizer's page.`
        : "A short list of what's on in Buffalo this weekend.",
    ),
    path: WEEKEND_PATH,
    indexable: count >= MIN_WEEKEND_PICKS,
  });
}

/** What's still to come: the page is made again every hour. */
function picksNow({ events, today }: EventReadContext) {
  return weekendPicks(events, today, localWallMinutes(new Date()));
}

/** "7:00 PM and 9:15 PM", and "also Sat at 7:00 PM" when it runs again. */
function showingsText({ date, showings }: WeekendPick): string {
  const times = showings
    .filter((showing) => showing.date === date)
    .map(({ time }) => time)
    .join(" and ");
  const later = [
    ...new Set(
      showings
        .filter((showing) => showing.date !== date)
        .map((showing) => longDay(showing.date).split(",")[0] ?? ""),
    ),
  ];
  return later.length > 0 ? `${times}, also ${later.join(" and ")}` : times;
}

function PickRow({ pick }: { pick: WeekendPick }) {
  const { event, name, venue } = pick;
  const admission = admissionWord(event.admission);
  return (
    <IndexRow
      href={eventPath(event.id)}
      title={name}
      meta={`${showingsText(pick)} · ${venue ?? event.host}`}
      detail={aboutPick(event.description, name)}
      side={admission ? <Tag>{admission}</Tag> : null}
    />
  );
}

export default async function WeekendPage() {
  const [jobs, context] = await Promise.all([
    readJobsSnapshot(),
    readEventContext(),
  ]);
  const { days, count, posted } = picksNow(context);
  const hostSlug = hostSlugLookup(jobs, context);
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: serializeJsonLd(
            listStructuredData({
              path: WEEKEND_PATH,
              name: TITLE,
              description: `Chosen events in Buffalo, ${weekendDates(context)}.`,
              crumbs: [
                { name: "Buffalo events", path: "/events" },
                { name: TITLE, path: WEEKEND_PATH },
              ],
              rows: days.flatMap(({ picks }) =>
                picks.map(({ event, date }) =>
                  toRow({ event, date }, hostSlug),
                ),
              ),
            }),
          ),
        }}
      />
      <IndexPage
        crumbs={[{ label: "Events", href: "/events" }]}
        title={TITLE}
        summary={
          count > 0
            ? `${weekendDates(context)}. ${count.toLocaleString("en-US")} picked from ${counted(posted, "event")} posted.`
            : weekendDates(context)
        }
        actions={
          <SendLink
            kind="list"
            variant="link"
            path={WEEKEND_PATH}
            title={TITLE}
            label="Send"
          />
        }
        more={
          <>
            <IndexNote>
              How we pick: one-off events before weekly ones, one from each
              place a day, and only events with a start time. Nobody pays to be
              here. Free or Paid shows when the organizer says so; check their
              page before you go.
            </IndexNote>
            <IndexLinks
              title="Everything else"
              links={[
                {
                  href: "/events?when=weekend",
                  label: "All events this weekend",
                  count: posted,
                },
                { href: "/events", label: "The whole week" },
                { href: "/events/host", label: "Hosting something? Add it" },
              ]}
            />
          </>
        }
      >
        {days.map(({ date, picks }) => (
          <IndexGroup
            key={date}
            id={date}
            title={longDay(date)}
            rows={picks.map((pick) => (
              <PickRow key={pick.event.id} pick={pick} />
            ))}
          />
        ))}
        {count === 0 ? (
          <Empty title="Nothing picked yet. Organizers post most weekends by Thursday." />
        ) : null}
      </IndexPage>
    </>
  );
}
