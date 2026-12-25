import type { Metadata } from "next";

import { newEventsOf } from "../_components/newEventsOf";

import { Empty } from "@/components/patterns/Empty";
import {
  IndexGroup,
  IndexPage,
  IndexRow,
} from "@/components/patterns/IndexPage";
import type { NewEvent } from "@/events/newEvents";
import { readEventContext } from "@/events/readContext";
import { publicPageMetadata } from "@/lib/publicPages";
import { PUBLIC_SITE_URL } from "@/lib/siteOrigin";

// /events?new=1 lands here through the proxy (events/eventsAddress.ts): one
// view of /events, never a page of its own in search results.
export const revalidate = 3600;

export const metadata: Metadata = publicPageMetadata({
  title: "New events this week",
  description:
    "Events in Buffalo and WNY first listed this week, each recurring one once.",
  alternates: { canonical: `${PUBLIC_SITE_URL}/events` },
  robots: { index: false, follow: true },
});

function row(event: NewEvent) {
  return (
    <IndexRow
      key={event.key}
      href={event.path}
      title={event.name}
      meta={[event.host, event.place].filter(Boolean).join(" · ")}
      side={event.when}
    />
  );
}

export default async function NewEventsPage() {
  const context = await readEventContext();
  const events = newEventsOf(context);
  const builders = events.filter((event) => event.forBuilders);
  const others = events.filter((event) => !event.forBuilders);
  return (
    <IndexPage
      crumbs={[{ label: "Events", href: "/events" }]}
      title="New events this week"
      summary="First listed here in the last seven days, soonest first. One that repeats is listed once."
      stamp={{
        from: "organizers’ own pages",
        checkedAt: context.snapshot.generatedAt,
      }}
    >
      {builders.length > 0 ? (
        <IndexGroup
          id="for-builders"
          title="For builders"
          count={builders.length}
          rows={builders.map(row)}
        />
      ) : null}
      {others.length > 0 ? (
        <IndexGroup
          id="everything-else"
          title={builders.length > 0 ? "Everything else" : "All new events"}
          count={others.length}
          visible={20}
          rows={others.map(row)}
        />
      ) : null}
      {events.length === 0 ? (
        <Empty
          headingAs="h2"
          title="No new events this week"
          action={{ href: "/events", label: "See what’s on" }}
        />
      ) : null}
    </IndexPage>
  );
}
