import { z } from "zod";

/**
 * One contract for an event source, whether it is a reviewed feed in this file
 * or an organizer-submitted source an admin approved (stored in Firestore).
 * Each source's events become EventSourceRecords with the source's defaults;
 * curated rows for the same event add detail on top.
 */
export const EventFeedSchema = z.object({
  id: z.string().regex(/^[a-z0-9][a-z0-9-]*$/),
  organization: z.string().min(1),
  format: z
    .enum(["ics", "squarespace", "jsonld", "page"])
    .describe(
      '"ics", "squarespace", and "jsonld" (schema.org Event markup) are read by code. "page" has none of these, so code proposes quoted spans of the page and Jev picks among them.',
    ),
  url: z.url({ protocol: /^https$/ }),
  relevance: z
    .enum(["all", "classify"])
    .describe(
      '"all" publishes every event (reviewed community calendars). "classify" is for broad calendars: Jev decides per event, and only events past RELEVANCE_GATE publish.',
    ),
  maxEvents: z
    .number()
    .int()
    .positive()
    .optional()
    .describe(
      "The feed's own hard cap; reaching it means the list may be truncated.",
    ),
  /** Hosts the feed and its event URLs may use. */
  allowedHosts: z.array(z.string().min(1)).min(1).readonly(),
  /** "wny-or-online" drops in-person events located outside Western New York. */
  scope: z.enum(["all", "wny-or-online"]),
  defaults: z.object({
    eventFamily: z.string().min(1),
    type: z.string(),
    audience: z.string(),
  }),
});

export type EventFeed = z.infer<typeof EventFeedSchema>;

export const LUMA_HOSTS = ["api.lu.ma", "luma.com", "lu.ma"] as const;
export const MEETUP_HOSTS = ["www.meetup.com", "meetup.com"] as const;

function lumaCalendar(
  id: string,
  organization: string,
  calendarId: string,
  defaults: EventFeed["defaults"],
): EventFeed {
  return {
    id,
    organization,
    format: "ics",
    url: `https://api.lu.ma/ics/get?entity=calendar&id=${calendarId}`,
    allowedHosts: LUMA_HOSTS,
    scope: "wny-or-online",
    relevance: "all",
    defaults,
  };
}

function meetupGroup(
  slug: string,
  organization: string,
  defaults: EventFeed["defaults"],
): EventFeed {
  return {
    id: `meetup-${slug}`,
    organization,
    format: "ics",
    url: `https://www.meetup.com/${slug}/events/ical/`,
    allowedHosts: MEETUP_HOSTS,
    scope: "all",
    relevance: "all",
    defaults,
  };
}

export const EVENT_FEEDS: readonly EventFeed[] = [
  lumaCalendar("luma-techbuffalo", "TechBuffalo", "cal-TyteaMcDPJRH2TO", {
    eventFamily: "TechBuffalo",
    type: "tech community event",
    audience: "WNY technology professionals and builders",
  }),
  lumaCalendar("luma-43north", "43North", "cal-cFu6Hm3l6iSO10h", {
    eventFamily: "43North events",
    type: "startup ecosystem event",
    audience: "founders, startup operators, and builders",
  }),
  lumaCalendar("luma-launch-ny", "Launch NY", "cal-nUnSotb14sVxm4h", {
    eventFamily: "Launch NY",
    type: "startup support workshop",
    audience: "Upstate New York founders and startups",
  }),
  meetupGroup("buffalogamespace", "Buffalo Game Space", {
    eventFamily: "Buffalo Game Space",
    type: "game developer meetup",
    audience: "game developers, artists, and players",
  }),
  meetupGroup("infosec-716", "Infosec 716", {
    eventFamily: "Infosec 716",
    type: "security community meetup",
    audience: "security practitioners and students",
  }),
  meetupGroup("buffalo-code-coffee", "Buffalo Code and Coffee", {
    eventFamily: "Buffalo Code and Coffee",
    type: "developer meetup",
    audience: "software developers of all levels",
  }),
  meetupGroup(
    "buffalo-startup-founder-101",
    "Founder Institute / Startup Founder 101",
    {
      eventFamily: "Founder Institute / Meetup",
      type: "founder education meetup",
      audience: "aspiring and early-stage founders",
    },
  ),
  meetupGroup("buffalo-rust-meetup", "Buffalo Rust Meetup", {
    eventFamily: "Buffalo Rust Meetup",
    type: "programming language meetup",
    audience: "Rust developers",
  }),
  meetupGroup("buffalo-wordpress", "Buffalo WordPress Meetup", {
    eventFamily: "Buffalo WordPress Meetup",
    type: "web developer meetup",
    audience: "WordPress developers and site builders",
  }),
  {
    id: "page-erie-county-business-events",
    organization: "Erie County Business Hub",
    format: "page",
    url: "https://www3.erie.gov/businesshub/call-action-community-business-events",
    allowedHosts: ["www3.erie.gov"],
    scope: "all",
    relevance: "all",
    defaults: {
      eventFamily: "Erie County community business events",
      type: "small business support session",
      audience: "small business owners and entrepreneurs",
    },
  },
  {
    id: "ub-calendar",
    organization: "University at Buffalo",
    format: "ics",
    // Active Data Calendar export; "60days" is the longest window it accepts
    // ("2months" redirects to an error page). About 1,900 events.
    url: "https://calendar.buffalo.edu/page/ical/?duration=60days",
    allowedHosts: ["calendar.buffalo.edu"],
    scope: "all",
    relevance: "classify",
    defaults: {
      eventFamily: "University at Buffalo events",
      type: "university event",
      audience: "UB students, researchers, and the Buffalo community",
    },
  },
  {
    id: "libcal-buffalo-erie-library",
    organization: "Buffalo & Erie County Public Library",
    format: "ics",
    // LibCal returns at most 500 events, oldest first from about a month ago,
    // so the unfiltered feed never reaches next week. Filtering to these
    // categories (Small Business, TechKnow Lab, Computers & the Internet,
    // Professional Development, Job Fair, Money & Finances, Launch Pad,
    // Training Event) keeps it near 300.
    url: "https://buffalolib.libcal.com/ical_subscribe.php?src=p&cid=12898&cat=43587,47509,41629,42916,42015,48880,48653,41652",
    allowedHosts: ["buffalolib.libcal.com"],
    scope: "all",
    relevance: "classify",
    maxEvents: 500,
    defaults: {
      eventFamily: "Buffalo & Erie County Public Library programs",
      type: "library program",
      audience: "Erie County residents",
    },
  },
  {
    id: "squarespace-wnylc",
    organization: "Western New York Law Center",
    format: "squarespace",
    // The HTML event list, not ?format=json: robots.txt disallows format=json.
    url: "https://www.wnylc.com/news-events",
    allowedHosts: ["www.wnylc.com"],
    scope: "all",
    relevance: "classify",
    defaults: {
      eventFamily: "Western New York Law Center clinics",
      type: "legal clinic",
      audience: "Buffalo residents and small business owners",
    },
  },
];

/**
 * Reviewed code feeds plus admin-approved data sources. A data source may not
 * reuse a code feed's id; code wins so a Firestore edit cannot replace a
 * reviewed feed.
 */
export function eventFeedRegistry(approved: readonly EventFeed[]): {
  feeds: EventFeed[];
  rejected: string[];
} {
  const ids = new Set(EVENT_FEEDS.map((feed) => feed.id));
  const feeds = [...EVENT_FEEDS];
  const rejected: string[] = [];
  for (const feed of approved) {
    if (ids.has(feed.id)) {
      rejected.push(`${feed.id}: id is already used by another source`);
      continue;
    }
    ids.add(feed.id);
    feeds.push(feed);
  }
  return { feeds, rejected };
}
