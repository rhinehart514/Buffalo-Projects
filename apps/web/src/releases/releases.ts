import { EVENTS_FEED_PATH } from "@/events/feed";
import { FUNDING_CALENDAR_PATH, FUNDING_FEED_PATH } from "@/funding/feed";
import type { FeedItem, FeedMeta } from "@/lib/feeds";
import { PUBLIC_SITE_URL } from "@/lib/publicPages";
import { todayIso } from "@/time/buffaloDate";

/**
 * A release a day from December 15, 2026 to January 1, 2027. A release is
 * added here the day it is live, never before: the page lists only what
 * shipped, so it promises nothing that isn't built.
 */
export const RELEASE_RUN = {
  from: "2026-12-15",
  to: "2027-01-01",
  days: 18,
} as const;

export const RELEASES_PATH = "/releases";
export const RELEASES_FEED_PATH = `${RELEASES_PATH}/feed`;

export interface ReleaseLink {
  label: string;
  href: string;
}

/** One thing that went live; a day can hold several. */
export interface ReleaseItem {
  /** Stable within its day: the anchor and the feed id. */
  id: string;
  title: string;
  /** One or two plain sentences for a person, only what is live. */
  says: string;
  /** What an agent can do now that it couldn't the day before. */
  agents: string;
  links: readonly ReleaseLink[];
  /** Pull requests on the public repository. */
  prs: readonly number[];
}

export interface Release {
  /** Buffalo date it went live, YYYY-MM-DD. */
  date: string;
  /** 1 to RELEASE_RUN.days. */
  day: number;
  items: readonly ReleaseItem[];
}

export const RELEASES: readonly Release[] = [
  {
    date: "2026-12-15",
    day: 1,
    items: [
      {
        id: "feeds",
        title: "Funding and events come to you",
        says: "Every funding program open to WNY founders, with its deadline, and every Buffalo event now come as feeds and calendars. Subscribe once from a calendar app, a feed reader or a Slack or Discord channel and they keep themselves current.",
        agents:
          "An agent can subscribe to funding deadlines and events by feed or calendar, read them on a schedule instead of searching again, and get each item's source and the day it was checked.",
        links: [
          { label: "Funding deadlines calendar", href: FUNDING_CALENDAR_PATH },
          { label: "Funding feed (RSS)", href: `${FUNDING_FEED_PATH}.xml` },
          { label: "Funding feed (JSON)", href: `${FUNDING_FEED_PATH}.json` },
          {
            label: "Startup events calendar",
            href: "/events/calendar.ics?topic=startups",
          },
          { label: "Events feed (RSS)", href: `${EVENTS_FEED_PATH}.xml` },
        ],
        prs: [443, 444],
      },
      {
        id: "start",
        title: "Start a project from a sentence or a repository",
        says: "Type what you're building or paste a repository and the same start flow reads it. You only give an email when you keep the project, and funding asks where you're based before it shows any total.",
        agents:
          "An agent can start its person's project from the same one line, and the person keeps it with one press.",
        links: [{ label: "Start a project", href: "/projects" }],
        prs: [450],
      },
      {
        id: "one-address",
        title: "One address for every agent",
        says: "Add buffaloprojects.com/mcp to Claude, ChatGPT, Cursor or VS Code once. Public jobs, events and funding work right away, and signing in from the same address brings in your own projects.",
        agents:
          "An agent calls sign_in on /mcp, its person says yes in the browser, and the same server then carries that person's projects. No second address.",
        links: [
          { label: "For developers and agents", href: "/developers#mcp" },
        ],
        prs: [445],
      },
      {
        id: "watch-funding",
        title: "Have ChatGPT or Claude watch funding for you",
        says: "One menu on the funding page opens ChatGPT or Claude with the line already written to check the funding list, or an event topic, every Monday. The deadlines also come as a calendar.",
        agents:
          "An agent gets a ready line to check Buffalo funding or an event topic every week and report what's new.",
        links: [{ label: "Funding", href: "/funding" }],
        prs: [446],
      },
      {
        id: "embeds",
        title: "Put Buffalo funding and events on any site",
        says: "Paste one line into any website or newsletter page and it shows startup funding open to WNY founders, soonest deadline first, or upcoming events by topic. Every row links back to its source.",
        agents:
          "An agent building a site for its person can drop in live Buffalo funding or events with one iframe.",
        links: [{ label: "Widgets", href: "/developers#widgets" }],
        prs: [447],
      },
      {
        id: "agent-reads",
        title: "Every page reads finished to agents",
        says: "Every public page now reaches agents and search crawlers as finished text instead of a loading screen, and every public answer carries a line saying where it came from.",
        agents:
          "An agent can read any public page directly, find the same reads on the A2A agent card, call GET /api/events, and repeat the credit line when it passes a result on.",
        links: [
          { label: "Agent card", href: "/.well-known/agent-card.json" },
          { label: "Events API", href: "/developers#events-api" },
        ],
        prs: [448, 449],
      },
    ],
  },
];

/** Releases live on `today` (Buffalo time), newest first. */
export function liveReleases(
  today: string = todayIso(),
  releases: readonly Release[] = RELEASES,
): Release[] {
  return releases
    .filter((release) => release.date <= today)
    .sort((a, b) => b.day - a.day);
}

export function releasePrUrl(pr: number): string {
  return `https://github.com/rhinehart514/Buffalo-Projects/pull/${pr}`;
}

export const RELEASES_FEED_META: FeedMeta = {
  title: "Buffalo Projects releases",
  description:
    "Buffalo, a better place to build with your agents: a release a day from Dec 15, 2026 to Jan 1, 2027, each listed once it is live.",
  homePageUrl: `${PUBLIC_SITE_URL}${RELEASES_PATH}`,
  feedPath: RELEASES_FEED_PATH,
};

export function releaseItemAnchor(release: Release, item: ReleaseItem): string {
  return `day-${release.day}-${item.id}`;
}

/** One feed item per thing that went live, so a day's later items reach subscribers too. */
export function releaseFeedItems(releases: readonly Release[]): FeedItem[] {
  return releases.flatMap((release) =>
    release.items.map((item) => {
      const url = `${PUBLIC_SITE_URL}${RELEASES_PATH}#${releaseItemAnchor(release, item)}`;
      return {
        id: `release:${release.date}:${item.id}`,
        url,
        sourceUrl: item.prs[0] ? releasePrUrl(item.prs[0]) : url,
        title: `Day ${release.day} of ${RELEASE_RUN.days}: ${item.title}`,
        summary: item.says,
        text: [
          item.says,
          `For agents: ${item.agents}`,
          ...item.links.map((link) => `${link.label}: ${absolute(link.href)}`),
        ].join("\n"),
        dateModified: `${release.date}T12:00:00-05:00`,
        tags: ["release"],
      };
    }),
  );
}

function absolute(href: string): string {
  return href.startsWith("http") ? href : `${PUBLIC_SITE_URL}${href}`;
}

/** What an agent reads at `buffalo://releases`. */
export function releasesForAgents(today: string = todayIso()) {
  return {
    run: RELEASE_RUN,
    page: `${PUBLIC_SITE_URL}${RELEASES_PATH}`,
    feed: `${PUBLIC_SITE_URL}${RELEASES_FEED_PATH}.xml`,
    releases: liveReleases(today).map((release) => ({
      date: release.date,
      day: release.day,
      items: release.items.map((item) => ({
        ...item,
        links: item.links.map((link) => ({
          label: link.label,
          url: absolute(link.href),
        })),
        prs: item.prs.map(releasePrUrl),
      })),
    })),
  };
}
