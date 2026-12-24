import { EVENTS_FEED_PATH } from "@/events/feed";
import { FUNDING_CALENDAR_PATH, FUNDING_FEED_PATH } from "@/funding/feed";
import type { FeedItem, FeedMeta } from "@/lib/feeds";
import { PROJECTS_PATH } from "@/lib/pagePaths";
import { PUBLIC_SITE_URL } from "@/lib/siteOrigin";
import {
  addDays,
  formatBuffaloDate,
  isWeekend,
  todayIso,
} from "@/time/buffaloDate";

const RUN = { from: "2026-12-18", to: "2027-01-01" };

/** Every date of the holiday run, weekends included. */
export const RELEASE_RUN_DATES: readonly string[] = (() => {
  const dates: string[] = [];
  for (let date = RUN.from; date <= RUN.to; date = addDays(date, 1)) {
    dates.push(date);
  }
  return dates;
})();
const RUN_WEEKDAYS = RELEASE_RUN_DATES.filter((date) => !isWeekend(date));

/** The holiday run: a release every weekday, each a numbered day and a door on /releases. */
export const RELEASE_RUN = { ...RUN, days: RUN_WEEKDAYS.length };

/** "Dec 18, 2026 to Jan 1, 2027". */
export const RELEASE_RUN_WORDS = `${formatBuffaloDate(RELEASE_RUN.from, { month: "short" })} to ${formatBuffaloDate(RELEASE_RUN.to, { month: "short" })}`;

/** The day of the run a date is, from 1; null for a weekend or any other date. */
export function releaseDay(date: string): number | null {
  return RUN_WEEKDAYS.indexOf(date) + 1 || null;
}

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
  /** The day's name on its door's tag: "The builder release". */
  name?: string;
  items: readonly ReleaseItem[];
}

/**
 * What shipped, during the holiday run and after it. A release is added here
 * the day it is live, never before: the pages list only what shipped, so they
 * promise nothing that isn't built.
 */
export const RELEASES: readonly Release[] = [
  {
    date: "2026-12-18",
    name: "The builder release",
    items: [
      {
        id: "board",
        title: "The board",
        says: "Everything you're building, by Stage, with this week's work and the next move.",
        agents: "Keeps the board current from your sources.",
        links: [{ label: "Open your board", href: PROJECTS_PATH }],
        prs: [528],
      },
      {
        id: "agent",
        title: "Your agent, plugged in",
        says: "Add buffaloprojects.com/mcp to Claude or ChatGPT. It knows your project, your team and what's due.",
        agents:
          "Calls buffalo.now first, then reads your teams and hands off tasks.",
        links: [{ label: "Add to your agent", href: "/developers#mcp" }],
        prs: [524, 526, 527],
      },
      {
        id: "start",
        title: "Start from a sentence or a repo",
        says: "Same start either way. Email only when you keep it.",
        agents: "Starts your project from one line.",
        links: [{ label: "Start a project", href: PROJECTS_PATH }],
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
    date: "2026-12-21",
    name: "The organization release",
    items: [
      {
        id: "keep-your-page",
        title: "Your organization's page is yours",
        says: "Find it, put in your work email and open the link. If the page lists your email's domain, you can edit right away. Otherwise a person checks first.",
        agents: "Finds an organization's page and links you to it.",
        links: [{ label: "Find your page", href: "/organizations" }],
        prs: [],
      },
      {
        id: "fix-your-jobs",
        title: "Speak for your own jobs",
        says: "Mark a job filled and it leaves the listings. Put the right pay beside one, signed by your team.",
        agents: "Reads your answer on each open role.",
        links: [{ label: "Find your page", href: "/organizations" }],
        prs: [],
      },
      {
        id: "post-from-your-page",
        title: "Post a job in one paste",
        says: "Paste the posting you already have, or its link. We fill in what it says, you check it, and people apply straight to you. Events and programs go up from your page.",
        agents: "Reads the jobs you post with every other Buffalo job.",
        links: [{ label: "Post a job", href: "/employers" }],
        prs: [],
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
    .sort((a, b) => b.date.localeCompare(a.date));
}

export function releasePrUrl(pr: number): string {
  return `https://github.com/rhinehart514/Buffalo-Projects/pull/${pr}`;
}

export const RELEASES_FEED_META: FeedMeta = {
  title: "Buffalo Projects releases",
  description: `Buffalo, a better place to build with your agents: a release every weekday from ${RELEASE_RUN_WORDS}, each listed once it is live.`,
  homePageUrl: `${PUBLIC_SITE_URL}${RELEASES_PATH}`,
  feedPath: RELEASES_FEED_PATH,
};

/** Where an item is on the change log, which lists every release. */
export function changelogPath(date: string, item: ReleaseItem): string {
  return `/changelog#${date}-${item.id}`;
}

/** The item's anchor behind its door on /releases. */
export function doorItemAnchor(day: number, item: ReleaseItem): string {
  return `day-${day}-${item.id}`;
}

/** An item's page and name: behind its numbered door, or on the change log after the run. */
function placeOf(
  date: string,
  item: ReleaseItem,
): { path: string; title: string } {
  const day = releaseDay(date);
  return day === null
    ? { path: changelogPath(date, item), title: item.title }
    : {
        path: `${RELEASES_PATH}#${doorItemAnchor(day, item)}`,
        title: `Day ${day} of ${RELEASE_RUN.days}: ${item.title}`,
      };
}

/** One feed item per thing that went live, so a day's later items reach subscribers too. */
export function releaseFeedItems(releases: readonly Release[]): FeedItem[] {
  return releases.flatMap((release) =>
    release.items.map((item) => {
      const { path, title } = placeOf(release.date, item);
      const url = `${PUBLIC_SITE_URL}${path}`;
      return {
        id: `release:${release.date}:${item.id}`,
        url,
        sourceUrl: item.prs[0] ? releasePrUrl(item.prs[0]) : url,
        title,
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
      day: releaseDay(release.date),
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
