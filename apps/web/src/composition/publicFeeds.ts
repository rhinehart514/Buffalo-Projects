import { EVENTS_FEED_PATH } from "@/events/feed";
import { FUNDING_CALENDAR_PATH, FUNDING_FEED_PATH } from "@/funding/feed";
import { PUBLIC_SITE_URL } from "@/lib/siteOrigin";
import { RELEASE_RUN_WORDS, RELEASES_FEED_PATH } from "@/releases/releases";

/**
 * Feeds and calendars anyone can subscribe to: agents on a schedule, feed
 * readers, the Slack and Discord apps that post a feed into a channel, and
 * calendar apps. One list, so llms.txt, agents.md and the MCP say the same.
 */
export interface PublicFeed {
  name: string;
  url: string;
  what: string;
}

const SITE = PUBLIC_SITE_URL;

export const PUBLIC_FEEDS: readonly PublicFeed[] = [
  {
    name: "Startup funding feed (JSON Feed)",
    url: `${SITE}${FUNDING_FEED_PATH}.json`,
    what: "Every grant, loan, investor, competition, accelerator and incubator open to WNY startups, soonest deadline first, with each fact quoted from the organizer's page. RSS: same path ending .xml.",
  },
  {
    name: "Funding deadlines calendar",
    url: `${SITE}${FUNDING_CALENDAR_PATH}`,
    what: "Every open program's deadline or opening day as one subscribable calendar, each with a reminder a week before.",
  },
  {
    name: "Startup and founder events feed (JSON Feed)",
    url: `${SITE}${EVENTS_FEED_PATH}.json?topic=startups`,
    what: "Upcoming founder and startup events in Buffalo and WNY, soonest first. Any event topic works (?topic=tech, networking, meetups, workshops, small-business); no topic lists every event. RSS: .xml.",
  },
  {
    name: "Startup and founder events calendar",
    url: `${SITE}/events/calendar.ics?topic=startups`,
    what: "The same events as a subscribable calendar; ?topic= works the same way.",
  },
  {
    name: "Releases feed (RSS)",
    url: `${SITE}${RELEASES_FEED_PATH}.xml`,
    what: `A new Buffalo Projects release every weekday from ${RELEASE_RUN_WORDS}, each listed once it is live. JSON Feed: same path ending .json.`,
  },
];

/** A feed URL tagged with where it was handed out, so `pnpm mcp:usage` can credit it. */
export function feedUrlVia(url: string, via: string): string {
  return `${url}${url.includes("?") ? "&" : "?"}via=${via}`;
}

/** Lines a person can hand their own agent to stay current without visiting. */
export const AGENT_SUBSCRIBE_PROMPTS: readonly string[] = [
  `Every Monday, read ${SITE}${FUNDING_FEED_PATH}.json?via=agent-task and tell me which Buffalo startup funding deadlines fall in the next 30 days, with each program's link.`,
  `Every Monday, read ${SITE}${EVENTS_FEED_PATH}.json?topic=startups&via=agent-task and list this week's founder events in Buffalo, with times and links.`,
];

/** What a feed item asks anyone who repeats it to say. */
export const FEED_CREDIT =
  "Each item carries a cite line (JSON Feed: _buffalo_projects.cite): credit Buffalo Projects and the organizer when you pass one on.";

export function feedLinksMarkdown(via: string): string {
  return PUBLIC_FEEDS.map(
    (feed) => `- [${feed.name}](${feedUrlVia(feed.url, via)}): ${feed.what}`,
  ).join("\n");
}
