import type { Metadata } from "next";

import { EventListView } from "../_components/EventListView";
import {
  hostSlugLookup,
  listMetadata,
  listStructuredData,
} from "../_components/topicData";

import { readEventContext } from "@/events/readContext";
import { buildThisWeekPage } from "@/events/topicPages";
import { serializeJsonLd } from "@/lib/jsonLd";
import { formatBuffaloDate, todayIso } from "@/time/buffaloDate";

export const revalidate = 3600;

const PATH = "/events/this-week";

async function loadPage() {
  return buildThisWeekPage(
    (await readEventContext()).events,
    todayIso(),
    hostSlugLookup(),
  );
}

export async function generateMetadata(): Promise<Metadata> {
  const page = await loadPage();
  return listMetadata({
    title: page.title,
    description: page.description,
    path: PATH,
    indexable: page.indexable,
  });
}

export default async function ThisWeekPage() {
  const page = await loadPage();
  const range = `${formatBuffaloDate(page.range.start, { weekday: "long", month: "long", day: "numeric", year: undefined })} to ${formatBuffaloDate(page.range.end, { weekday: "long", month: "long", day: "numeric", year: undefined })}`;
  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: serializeJsonLd(
            listStructuredData({
              path: PATH,
              name: page.heading,
              description: page.description,
              crumbs: [
                { name: "Buffalo events", path: "/events" },
                { name: "This week", path: PATH },
              ],
              rows: page.rows,
            }),
          ),
        }}
      />
      <EventListView
        title={page.heading}
        intro={
          <p>
            {page.count > 0
              ? `${page.count} public event${page.count === 1 ? "" : "s"} still ahead this week, ${range}, from Buffalo and Western New York hosts.`
              : `Nothing left on the public calendar for ${range}.`}{" "}
            Pick a topic to see what is coming up after this week too.
          </p>
        }
        crumbs={[
          { label: "Buffalo Projects", href: "/" },
          { label: "Events", href: "/events" },
          { label: "This week" },
        ]}
        groups={page.groups}
        emptyText="No public events are left this week. The topic pages list what is coming next."
        // Every topic stays linked; the count shows only when it has events.
        topics={page.topics.map(({ count, ...topic }) =>
          count > 0 ? { ...topic, count } : topic,
        )}
        showRowTopics
        calendar={{
          httpsUrl: "/events/calendar.ics",
          webcalUrl: "webcal://buffaloprojects.com/events/calendar.ics",
        }}
      />
    </>
  );
}
