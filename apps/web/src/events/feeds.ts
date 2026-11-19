import { z } from "zod";

export const EVENT_SOURCE_FORMATS = [
  "ics",
  "squarespace",
  "jsonld",
  "tribe",
  "libcal",
  "sheas",
  "page",
] as const;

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
    .enum(EVENT_SOURCE_FORMATS)
    .describe(
      '"ics", "squarespace", "jsonld" (schema.org Event markup), "tribe" (the WordPress The Events Calendar REST API), "libcal" (Springshare LibCal\'s public calendar list), and "sheas" (Shea\'s performances API) are read by code. "page" has none of these, so code proposes quoted spans of the page and Jev picks among them.',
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
  horizonDays: z
    .number()
    .int()
    .positive()
    .optional()
    .describe(
      "Read only events starting within this many days. A capped feed that still reaches past the horizon is complete for it.",
    ),
  crawlDelaySeconds: z
    .number()
    .positive()
    .optional()
    .describe(
      "The site's robots.txt Crawl-delay, kept between requests when a source takes several (pages, days).",
    ),
  firstPageOnly: z
    .boolean()
    .optional()
    .describe(
      "Read the bare endpoint's first page only: the site's robots.txt disallows query strings.",
    ),
  includeCategories: z
    .array(z.string().min(1))
    .min(1)
    .optional()
    .describe(
      "For Tribe calendars that mix public events with board meetings and court dates: publish only events in one of these categories (case-insensitive).",
    ),
  defaultVenue: z
    .string()
    .min(1)
    .optional()
    .describe(
      "The organizer's own building, used when its own calendar names no venue for an event. Only for single-venue organizers such as a museum.",
    ),
  eventLinkSelector: z
    .string()
    .min(1)
    .optional()
    .describe(
      "For JSON-LD calendars that publish Event data only on detail pages: follow these official event links, sequentially, up to maxEvents (default 150).",
    ),
  eventDescriptionSelector: z
    .string()
    .min(1)
    .optional()
    .describe(
      "The official detail page's description, used only when its Event JSON-LD omits one.",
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

/** A WordPress site running The Events Calendar's public REST API. */
function tribeCalendar(
  id: string,
  organization: string,
  host: string,
  defaults: EventFeed["defaults"],
  options: Partial<
    Pick<
      EventFeed,
      | "crawlDelaySeconds"
      | "defaultVenue"
      | "firstPageOnly"
      | "horizonDays"
      | "includeCategories"
      | "scope"
    >
  > = {},
): EventFeed {
  return {
    id: `tribe-${id}`,
    organization,
    format: "tribe",
    url: `https://${host}/wp-json/tribe/events/v1/events`,
    allowedHosts: [host],
    scope: "wny-or-online",
    relevance: "all",
    horizonDays: 90,
    ...options,
    defaults,
  };
}

const EVENT_SOURCE_DEFINITIONS: readonly {
  priority: number;
  feed: EventFeed;
}[] = [
  {
    priority: 0,
    feed: lumaCalendar(
      "luma-techbuffalo",
      "TechBuffalo",
      "cal-TyteaMcDPJRH2TO",
      {
        eventFamily: "TechBuffalo",
        type: "tech community event",
        audience: "WNY technology professionals and builders",
      },
    ),
  },
  {
    priority: 1,
    feed: lumaCalendar("luma-43north", "43North", "cal-cFu6Hm3l6iSO10h", {
      eventFamily: "43North events",
      type: "startup ecosystem event",
      audience: "founders, startup operators, and builders",
    }),
  },
  {
    priority: 2,
    feed: lumaCalendar("luma-launch-ny", "Launch NY", "cal-nUnSotb14sVxm4h", {
      eventFamily: "Launch NY",
      type: "startup support workshop",
      audience: "Upstate New York founders and startups",
    }),
  },
  {
    priority: 3,
    feed: meetupGroup("buffalogamespace", "Buffalo Game Space", {
      eventFamily: "Buffalo Game Space",
      type: "game developer meetup",
      audience: "game developers, artists, and players",
    }),
  },
  {
    priority: 4,
    feed: meetupGroup("infosec-716", "Infosec 716", {
      eventFamily: "Infosec 716",
      type: "security community meetup",
      audience: "security practitioners and students",
    }),
  },
  {
    priority: 5,
    feed: meetupGroup("buffalo-code-coffee", "Buffalo Code and Coffee", {
      eventFamily: "Buffalo Code and Coffee",
      type: "developer meetup",
      audience: "software developers of all levels",
    }),
  },
  {
    priority: 6,
    feed: meetupGroup(
      "buffalo-startup-founder-101",
      "Founder Institute / Startup Founder 101",
      {
        eventFamily: "Founder Institute / Meetup",
        type: "founder education meetup",
        audience: "aspiring and early-stage founders",
      },
    ),
  },
  {
    priority: 7,
    feed: meetupGroup("buffalo-rust-meetup", "Buffalo Rust Meetup", {
      eventFamily: "Buffalo Rust Meetup",
      type: "programming language meetup",
      audience: "Rust developers",
    }),
  },
  {
    priority: 8,
    feed: meetupGroup("buffalo-wordpress", "Buffalo WordPress Meetup", {
      eventFamily: "Buffalo WordPress Meetup",
      type: "web developer meetup",
      audience: "WordPress developers and site builders",
    }),
  },
  {
    priority: 9,
    feed: {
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
  },
  {
    priority: 10,
    feed: {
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
  },
  {
    priority: 11,
    feed: {
      id: "libcal-buffalo-erie-library",
      organization: "Buffalo & Erie County Public Library",
      format: "libcal",
      // The day list the library's own calendar page loads. The ICS export
      // stops at 500 events counted from about a month back, so it never
      // reached next week; this reads every program, one day at a time, at
      // the 10-second Crawl-delay in buffalolib.libcal.com/robots.txt.
      url: "https://buffalolib.libcal.com/ajax/calendar/list?c=12898",
      allowedHosts: ["buffalolib.libcal.com"],
      scope: "all",
      relevance: "classify",
      horizonDays: 30,
      crawlDelaySeconds: 10,
      defaults: {
        eventFamily: "Buffalo & Erie County Public Library programs",
        type: "library program",
        audience: "Erie County residents",
      },
    },
  },
  {
    priority: 12,
    feed: {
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
  },
  {
    priority: 13,
    feed: {
      id: "25live-buffalo-state",
      organization: "Buffalo State University",
      format: "ics",
      // 25Live Publisher (formerly Trumba). The export holds 500 events
      // running years ahead, so the next 90 days are complete; each event's
      // page on suny.buffalostate.edu is its X-TRUMBA-LINK.
      url: "https://25livepub.collegenet.com/calendars/buffalo-state-events.ics",
      allowedHosts: ["25livepub.collegenet.com", "suny.buffalostate.edu"],
      scope: "all",
      relevance: "classify",
      maxEvents: 500,
      horizonDays: 90,
      defaults: {
        eventFamily: "Buffalo State events",
        type: "campus event",
        audience: "Buffalo State students and the Buffalo community",
      },
    },
  },
  {
    priority: 14,
    feed: {
      id: "sheas-performing-arts",
      organization: "Shea's Performing Arts Center",
      format: "sheas",
      // The WordPress REST list sheas.org itself uses; _fields keeps it small.
      url: "https://www.sheas.org/wp-json/wp/v2/performances?per_page=100&_fields=link,title,class_list,theatre,performances,show_details_top",
      allowedHosts: ["www.sheas.org"],
      scope: "all",
      relevance: "all",
      defaults: {
        eventFamily: "Shea's Performing Arts Center",
        type: "stage performance",
        audience: "theatergoers",
      },
    },
  },
  {
    priority: 15,
    feed: tribeCalendar(
      "bpo",
      "Buffalo Philharmonic Orchestra",
      "bpo.org",
      {
        eventFamily: "Buffalo Philharmonic Orchestra",
        type: "orchestra concert",
        audience: "concertgoers",
      },
      { horizonDays: 365 },
    ),
  },
  {
    priority: 16,
    feed: tribeCalendar(
      "kleinhans",
      "Kleinhans Music Hall",
      "kleinhansbuffalo.org",
      {
        eventFamily: "Kleinhans Music Hall",
        type: "concert",
        audience: "concertgoers",
      },
      { horizonDays: 365 },
    ),
  },
  {
    priority: 17,
    feed: tribeCalendar(
      "buffalo-iron-works",
      "Buffalo Iron Works",
      "buffaloironworks.com",
      {
        eventFamily: "Buffalo Iron Works",
        type: "live music show",
        audience: "live music fans",
      },
    ),
  },
  {
    priority: 18,
    feed: tribeCalendar("buffalo-zoo", "Buffalo Zoo", "buffalozoo.org", {
      eventFamily: "Buffalo Zoo",
      type: "zoo event",
      audience: "families and zoo visitors",
    }),
  },
  {
    priority: 19,
    feed: tribeCalendar(
      "explore-and-more",
      "Explore & More Children's Museum",
      "exploreandmore.org",
      {
        eventFamily: "Explore & More Children's Museum",
        type: "children's museum program",
        audience: "kids and families",
      },
      {
        crawlDelaySeconds: 10,
        defaultVenue:
          "Explore & More Children's Museum, 130 Main Street, Buffalo, NY 14202",
      },
    ),
  },
  {
    priority: 20,
    feed: tribeCalendar(
      "buffalo-history-museum",
      "Buffalo History Museum",
      "buffalohistory.org",
      {
        eventFamily: "Buffalo History Museum",
        type: "history museum program",
        audience: "history lovers and museum visitors",
      },
      // robots.txt disallows every URL with a query string ("Disallow: /*?"),
      // so only the bare endpoint's first page: the next ten events.
      { crawlDelaySeconds: 3, firstPageOnly: true },
    ),
  },
  {
    priority: 21,
    feed: tribeCalendar(
      "riviera-theatre",
      "Riviera Theatre",
      "rivieratheatre.org",
      {
        eventFamily: "Riviera Theatre",
        type: "live show",
        audience: "concertgoers and theatergoers",
      },
      { horizonDays: 365 },
    ),
  },
  {
    priority: 22,
    feed: tribeCalendar(
      "irish-classical-theatre",
      "Irish Classical Theatre Company",
      "irishclassical.com",
      {
        eventFamily: "Irish Classical Theatre Company",
        type: "theater performance",
        audience: "theatergoers",
      },
      // Same robots.txt rules as the History Museum: no query strings and a
      // 3-second Crawl-delay, so the bare endpoint's first ten performances.
      { crawlDelaySeconds: 3, firstPageOnly: true },
    ),
  },
  {
    priority: 23,
    feed: tribeCalendar(
      "buffalo-riverworks",
      "Buffalo RiverWorks",
      "buffaloriverworks.com",
      {
        eventFamily: "Buffalo RiverWorks",
        type: "live event",
        audience: "concertgoers and visitors",
      },
    ),
  },
  {
    priority: 24,
    feed: tribeCalendar(
      "sportsmens-tavern",
      "Sportsmen's Tavern",
      "sportsmensbuffalo.com",
      {
        eventFamily: "Sportsmen's Tavern",
        type: "live music show",
        audience: "live music fans",
      },
    ),
  },
  {
    priority: 25,
    feed: tribeCalendar(
      "wny-book-arts",
      "WNY Book Arts Center",
      "wnybookarts.org",
      {
        eventFamily: "WNY Book Arts Center",
        type: "book arts workshop",
        audience: "artists, makers, and the curious",
      },
    ),
  },
  {
    priority: 26,
    feed: tribeCalendar(
      "buffalo-naval-park",
      "Buffalo and Erie County Naval & Military Park",
      "buffalonavalpark.org",
      {
        eventFamily: "Buffalo Naval Park",
        type: "museum event",
        audience: "families and history lovers",
      },
    ),
  },
  {
    priority: 27,
    feed: {
      id: "jsonld-town-ballroom",
      organization: "Town Ballroom",
      format: "jsonld",
      url: "https://townballroom.com/events/",
      eventLinkSelector: ".eventMoreInfo a[href]",
      eventDescriptionSelector: ".singleEventDescription",
      maxEvents: 150,
      allowedHosts: ["townballroom.com"],
      scope: "wny-or-online",
      relevance: "all",
      defaults: {
        eventFamily: "Town Ballroom",
        type: "live music show",
        audience: "live music fans",
      },
    },
  },
  {
    priority: 28,
    feed: {
      id: "squarespace-kavinoky",
      organization: "D'Youville Kavinoky Theatre",
      format: "squarespace",
      // The calendar block's collection, linked by the official sitemap.
      // robots.txt forbids Squarespace JSON and ICS query exports.
      url: "https://www.kavinokytheatre.com/upcoming-events",
      allowedHosts: ["www.kavinokytheatre.com"],
      scope: "all",
      relevance: "all",
      defaults: {
        eventFamily: "D'Youville Kavinoky Theatre",
        type: "theater performance",
        audience: "theatergoers",
      },
    },
  },
  {
    priority: 29,
    feed: {
      id: "squarespace-road-less-traveled",
      organization: "Road Less Traveled Productions",
      format: "squarespace",
      // The HTML event list: robots.txt disallows ?format=json and ?format=ical.
      url: "https://www.roadlesstraveledproductions.org/calendar",
      allowedHosts: ["www.roadlesstraveledproductions.org"],
      scope: "all",
      relevance: "all",
      defaults: {
        eventFamily: "Road Less Traveled Productions",
        type: "theater performance",
        audience: "theatergoers",
      },
    },
  },
  {
    priority: 30,
    feed: tribeCalendar("squeaky-wheel", "Squeaky Wheel", "squeaky.org", {
      eventFamily: "Squeaky Wheel Film & Media Art Center",
      type: "media arts event",
      audience: "filmmakers, media artists, and creative technologists",
    }),
  },
  {
    priority: 31,
    feed: meetupGroup("serendipitylabssenecaone", "Serendipity Labs Buffalo", {
      eventFamily: "Serendipity Labs Buffalo",
      type: "coworking networking event",
      audience: "founders, freelancers, and remote workers",
    }),
  },
  {
    priority: 32,
    feed: meetupGroup("wnyybp", "WNY Young Business Professionals", {
      eventFamily: "WNY Young Business Professionals",
      type: "business networking event",
      audience: "young professionals and entrepreneurs",
    }),
  },
  {
    priority: 33,
    feed: lumaCalendar(
      "luma-upstate-venture-connect",
      "Upstate Venture Connect",
      "cal-6Y2CVpOut7hZrJj",
      {
        eventFamily: "Upstate Venture Connect",
        type: "startup ecosystem event",
        audience: "Upstate New York founders and startup operators",
      },
    ),
  },
  {
    priority: 34,
    feed: lumaCalendar("luma-bootsector", "BootSector", "cal-TlNCF8aP6PP0m3c", {
      eventFamily: "BootSector",
      type: "startup community event",
      audience: "founders, builders, and startup operators",
    }),
  },
  // Holiday-season sources, November 19, 2026. See SOURCES.md.
  {
    priority: 35,
    feed: tribeCalendar(
      "buffalo-place",
      "Buffalo Place",
      "news.buffaloplace.com",
      {
        eventFamily: "Buffalo Place downtown calendar",
        type: "downtown Buffalo event",
        audience: "downtown visitors and residents",
      },
      { horizonDays: 120 },
    ),
  },
  {
    priority: 36,
    feed: tribeCalendar(
      "buffalo-jewish-federation",
      "Jewish Federation of Greater Buffalo",
      "buffalojewishfederation.org",
      {
        eventFamily: "Jewish Federation of Greater Buffalo community calendar",
        type: "Jewish community event",
        audience: "the Jewish community and neighbors",
      },
    ),
  },
  {
    priority: 37,
    feed: tribeCalendar(
      "lancaster-village",
      "Village of Lancaster",
      "lancastervillageny.gov",
      {
        eventFamily: "Village of Lancaster events",
        type: "village event",
        audience: "Lancaster residents and families",
      },
      {
        // robots.txt: Crawl-delay 10, and no /events/ pages or ?ical= links.
        // The REST endpoint is not listed, so only it is read.
        crawlDelaySeconds: 10,
        horizonDays: 120,
        // The same calendar lists board meetings and Justice Court dates.
        includeCategories: ["Village Event", "Family Events", "Adult Events"],
        // A village's own calendar is local, even where a venue is named only
        // "Central Business District".
        scope: "all",
      },
    ),
  },
  {
    priority: 38,
    feed: tribeCalendar(
      "clarence-chamber",
      "Clarence Chamber of Commerce",
      "clarencechamber.org",
      {
        eventFamily: "Clarence Chamber of Commerce",
        type: "chamber and community event",
        audience: "Clarence residents, families and business owners",
      },
      // robots.txt disallows every URL with a query string ("Disallow: /*?"),
      // so only the bare endpoint's first page: the next ten events.
      { crawlDelaySeconds: 3, firstPageOnly: true },
    ),
  },
  {
    priority: 39,
    feed: tribeCalendar(
      "feedmore-wny",
      "FeedMore WNY",
      "www.feedmorewny.org",
      {
        eventFamily: "FeedMore WNY",
        type: "hunger relief event",
        audience: "volunteers, donors and neighbors",
      },
      { horizonDays: 120 },
    ),
  },
  {
    priority: 40,
    feed: tribeCalendar(
      "wny-prism",
      "WNY PRISM",
      "www.wnyprism.org",
      {
        eventFamily: "WNY PRISM",
        type: "invasive species workshop",
        audience: "volunteers, land owners and naturalists",
      },
      { horizonDays: 120 },
    ),
  },
];

export const EVENT_FEEDS: readonly EventFeed[] = EVENT_SOURCE_DEFINITIONS.map(
  (source) => source.feed,
);

export function eventSourcePriority(feedId: string): number | undefined {
  return EVENT_SOURCE_DEFINITIONS.find((source) => source.feed.id === feedId)
    ?.priority;
}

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
