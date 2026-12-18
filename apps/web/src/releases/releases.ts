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
        id: "start",
        title: "Start from a sentence or a repo",
        says: "Same start either way. Email only when you keep it.",
        agents: "Starts your project from one line.",
        links: [{ label: "Start a project", href: "/projects" }],
        prs: [450],
      },
      {
        id: "one-address",
        title: "One MCP address",
        says: "Add buffaloprojects.com/mcp once. Sign in there for your projects.",
        agents: "Calls sign_in, then reads your projects.",
        links: [{ label: "Add to your agent", href: "/developers#mcp" }],
        prs: [445],
      },
      {
        id: "feeds",
        title: "Funding deadlines in your calendar",
        says: "Funding and events as calendars and feeds. Subscribe once.",
        agents: "Subscribes instead of searching again.",
        links: [
          { label: "Subscribe", href: FUNDING_CALENDAR_PATH },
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
        id: "watch-funding",
        title: "ChatGPT or Claude watches funding",
        says: "One menu on Funding sets up a Monday check.",
        agents: "Checks funding every Monday and reports what's new.",
        links: [{ label: "Open Funding", href: "/funding" }],
        prs: [446],
      },
      {
        id: "embeds",
        title: "Funding and events on your site",
        says: "One iframe. Soonest deadline first, every row linked to its source.",
        agents: "Drops live Buffalo funding into a site it builds.",
        links: [{ label: "Get the code", href: "/developers#widgets" }],
        prs: [447],
      },
      {
        id: "agent-reads",
        title: "Pages agents can read",
        says: "Every public page loads as finished text, with a credit line.",
        agents: "Reads any page, the agent card and GET /api/events.",
        links: [
          { label: "Agent card", href: "/.well-known/agent-card.json" },
          { label: "Events API", href: "/developers#events-api" },
        ],
        prs: [448, 449],
      },
    ],
  },
  {
    date: "2026-12-16",
    day: 2,
    items: [
      {
        id: "needs-you",
        title: "Projects opens on what needs you",
        says: "One list across every project: whose move it is and how long it has waited.",
        agents: "Reads what waits on you before it does anything else.",
        links: [{ label: "Open Projects", href: "/projects" }],
        prs: [476, 477, 482],
      },
      {
        id: "team-projects",
        title: "Your team's projects on your board",
        says: "Join a team and its projects are rows on your Projects, with whose they are.",
        agents: "Brings your projects in and sets up your team, with your yes.",
        links: [{ label: "Open Projects", href: "/projects" }],
        prs: [478, 483, 484],
      },
      {
        id: "claude-sign-up",
        title: "Sign up with your Claude account",
        says: "Adding Buffalo Projects in Claude? Continue with Claude and you have an account.",
        agents: "Connects without a second sign-up.",
        links: [{ label: "Add to your agent", href: "/developers#mcp" }],
        prs: [487],
      },
    ],
  },
  {
    date: "2026-12-17",
    day: 3,
    items: [
      {
        id: "handoffs",
        title: "Handoffs that close themselves",
        says: "Hand a task to a person or an agent. It closes when your own source shows it done.",
        agents:
          "Takes a task, and the deploy or commit that finishes it closes it.",
        links: [{ label: "Open Projects", href: "/projects" }],
        prs: [504],
      },
      {
        id: "first-call",
        title: "One first call for your agent",
        says: "Your agent opens with what waits on you, your week and the funding deadline that matters.",
        agents: "Calls buffalo.now once and knows where to start.",
        links: [{ label: "Add to your agent", href: "/developers#mcp" }],
        prs: [511, 512, 518, 523],
      },
      {
        id: "preview-writes",
        title: "See a write before it happens",
        says: "Every change an agent makes can be previewed first. Ask what is held about you any time.",
        agents: "Passes preview and reads back what it would save.",
        links: [{ label: "Add to your agent", href: "/developers#mcp" }],
        prs: [519],
      },
    ],
  },
  {
    date: "2026-12-18",
    day: 4,
    items: [
      {
        id: "board",
        title: "A dense Projects board",
        says: "Rows grouped by Stage, a chart in every column and a menu on every row.",
        agents: "Reads the same board, row for row.",
        links: [{ label: "Open Projects", href: "/projects" }],
        prs: [528],
      },
      {
        id: "same-cards",
        title: "Your agent reads the cards you see",
        says: "Needs you reaches your agent in the same order, each item with the call that acts on it.",
        agents:
          "Reads Needs you from buffalo.now and what takes each item off.",
        links: [{ label: "Add to your agent", href: "/developers#mcp" }],
        prs: [529],
      },
      {
        id: "onboard",
        title: "Start with what you're working on",
        says: "Setup offers your five newest repos and asks for one or two, not everything you have.",
        agents: "Runs buffalo.onboard and brings in only what you pick.",
        links: [{ label: "Start a project", href: "/projects" }],
        prs: [526],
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
