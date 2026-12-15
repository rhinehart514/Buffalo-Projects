import { EVENT_TOPIC_SLUGS } from "@buffalo/schema";

import { parseLocalEventTiming, statesEndTime } from "./eventTiming";
import { spansDays } from "./feedFormatting";
import { nextOccurrenceDate } from "./occurrence";
import type { EventRelevance, PublishedEvent } from "./schema";

import { addDays, dayNumber, weekStart } from "@/time/buffaloDate";

/**
 * A small, curated set of event topics with real search demand ("tech events
 * buffalo", "concerts in buffalo", "things to do with kids in buffalo").
 * Source `type` strings are free text and too fragmented to page on, so each
 * topic is a deterministic rule over the fields the source already gave us:
 * Jev's relevance category first, then the type, then the host, and only then
 * a few unambiguous title words. An event can belong to several topics.
 *
 * "Free events" lists only events whose own source states they are free (the
 * record's `admission`) or whose title says so; calling something free that
 * is not is worse than leaving it out.
 */
export { EVENT_TOPIC_SLUGS };

export type EventTopicSlug = (typeof EVENT_TOPIC_SLUGS)[number];

/** The fields a topic rule may read: what the organizer's source said. */
export type EventTopicInput = Pick<
  PublishedEvent,
  "name" | "type" | "host" | "audience"
> & {
  relevance?: Pick<EventRelevance, "category"> | undefined;
  admission?: PublishedEvent["admission"];
};

export interface EventTopic {
  readonly slug: EventTopicSlug;
  /** Short chip label. */
  readonly label: string;
  /** Plural noun phrase for headings: "Tech & AI events". */
  readonly heading: string;
  /** Search-result title before the count: "Tech & AI Events in Buffalo". */
  readonly searchTitle: string;
  /** One sentence on what the page lists, shown under the heading. */
  readonly summary: string;
  readonly matches: (event: EventTopicInput) => boolean;
}

const has = (pattern: RegExp, value: string) => pattern.test(value);

const TECH_TYPE =
  /\b(?:developers?|dev|devops|tech|technology|technical|security|infosec|cyber\w*|hackathons?|hacking|coding|code|software|data|computing|game jam|ai)\b/iu;
// Case-sensitive: "AI" the acronym, never the letters inside a word.
const TECH_NAME_ACRONYM = /\b(?:AI|LLMs?|ML)\b/u;
const TECH_NAME =
  /\b(?:artificial intelligence|machine learning|python|javascript|rust|wordpress|hackathon|cybersecurity|infosec|robotics|game dev\w*)\b/iu;
// Hosts whose every listing is a technology community's own event.
const TECH_HOST =
  /\b(?:techbuffalo|buffalo game space|infosec 716|code and coffee|rust meetup|wordpress meetup|ub ?hacking|ubnetdef|ub acm|ub forge|devops buffalo|data science community|women in tech|infotech wny|buffaio|makeopensource|bit haven)\b/iu;

const STARTUP_TYPE =
  /\b(?:founders?|startups?|entrepreneur\w*|investors?|pitch|venture|incubat\w*|accelerator|demo day|innovation|business plan|capital)\b/iu;
// Titles that name the startup itself: "Startup Wednesday", "Pitch Your
// Buffalo", "Founders Breakfast". Never a bare "capital" or "venture" here,
// which titles use for other things.
// "Pitch Perfect" and "Founders Day" are not startup events.
const STARTUP_NAME =
  /\b(?:startups?|founders?(?!'?s?\s+day)|pitch (?:nights?|competitions?|days?|events?|sessions?|practice|decks?)|pitch your|demo day|accelerators?|incubators?|venture capital|angel investors?|entrepreneurs?|entrepreneurship|business plan)\b/iu;
// Organizations whose listings are startup-ecosystem programs.
const STARTUP_HOST =
  /\b(?:43north|launch ny|upstate venture connect|bootsector|19 ideas|wny venture association|startup grind|founder institute|founders first|blackstone launchpad|ub startup|z80 labs|incubator network|entrepreneurial leadership)\b/iu;

const NETWORKING_TYPE =
  /\b(?:networking|coffee meetup|happy hour|reception|mixer|coworking)\b/iu;
const NETWORKING_NAME =
  /\b(?:networking|mixer|happy hour|reception|open coffee)\b/iu;

const MEETUP_TYPE = /\b(?:meetups?|meet-ups?|meetings?|hangouts?)\b/iu;
const MEETUP_NAME = /\b(?:meetups?|hangouts?)\b/iu;

const WORKSHOP_WORDS =
  /\b(?:workshops?|class(?:es)?|certification|skillshop|bootcamp|training|course|webinar)\b/iu;

// A source typed "startup support workshop" also lists its receptions and
// investor matching sessions; the title wins when it says otherwise.
const NOT_A_CLASS =
  /\b(?:reception|celebration|connect|awards?|gala|party|forum)\b/iu;

const MAKER_WORDS =
  /\b(?:maker\w*|hackerspace|fab ?lab|fabrication|3d print\w*|laser cut\w*|cricut|soldering|woodworking|electronics|arduino|raspberry pi|cnc)\b/iu;

const CAREER_TYPE =
  /\b(?:careers?|hiring|job fair|recruit\w*|internships?|employer)\b/iu;
const CAREER_NAME =
  /\b(?:career fair|job fair|opportunity fair|industry day|career trek|careers?)\b/iu;

const SMALL_BUSINESS_TYPE =
  /\b(?:small business|lender|business acquisition|buying a business)\b/iu;
// Organizations that exist to help people start and run small businesses.
const SMALL_BUSINESS_HOST =
  /\b(?:women'?s business center|sbdc|small business development center|score western ny|business hub|veterans business outreach)\b/iu;

const UB_HOST = /^(?:university at buffalo|ub\b|ubhacking|suny buffalo)/iu;

const MUSIC_WORDS =
  /\b(?:concerts?|music|musical performance|orchestras?|symphon\w*|philharmonic|recitals?|jazz|choirs?|choral|opera|open mic|bluegrass|singer-songwriter|live band)\b/iu;

const ARTS_TYPE =
  /\b(?:theat(?:er|re)\w*|musicals?|plays?|broadway|comedy|dance|film|screenings?|museum|gallery|art|arts|exhibit\w*|history|drag|stage|poetry|writers?)\b/iu;
const ARTS_NAME =
  /\b(?:exhibit(?:ion)?s?|galler(?:y|ies)|film screening|art walk|theat(?:er|re)|ballet|poetry|art show|gallery talk)\b/iu;

const FAMILY_WORDS =
  /\b(?:famil(?:y|ies)|children'?s|kids?|storytimes?|story time|toddlers?|preschool\w*|babies|baby|lego|zoo|teens?|tweens?)\b/iu;

const FESTIVAL_NAME =
  /\b(?:\w*fest|festivals?|fairs?|parades?|(?:holiday|craft|farmers'?|night|flea|christmas|artisan|makers'?) markets?|bazaars?|trunk or treat|tree lighting)\b/iu;
const FESTIVAL_TYPE = /\b(?:festivals?|fairs?)\b/iu;

const FOOD_WORDS =
  /\b(?:tastings?|beer|brew\w*|wines?|winery|cocktails?|food trucks?|cooking|baking|culinary|brunch|chili cook-?off|fish fry|farmers'? markets?)\b/iu;

const SPORTS_TYPE =
  /\b(?:sports?|athletics?|hockey|basketball|football|soccer|skating|hik(?:e|es|ing)|nature|outdoors?|races?|fitness|yoga)\b/iu;
const SPORTS_NAME =
  /\b(?:hockey|basketball|football|soccer|volleyball|lacrosse|baseball|softball|wrestling|swim\w*|skating|hik(?:e|es|ing)|5k|10k|marathon|fun run|yoga|bike ride|nature walk|birding)\b/iu;

const COMMUNITY_WORDS =
  /\b(?:community meetings?|town halls?|public hearings?|volunteer\w*|fundraisers?|food drive|blood drive|clean[- ]?ups?|civic|heritage)\b/iu;
const COMMUNITY_TYPE = /\b(?:community|civic|fundraiser)\b/iu;

const TALK_WORDS =
  /\b(?:lectures?|talks?|panels?|book clubs?|author|symposium|colloquium|speaker series|discussion)\b/iu;

const LIBRARY_HOST = /\blibrar(?:y|ies)\b/iu;

/** A title that says so: "Free Family Day", "Free admission", "(Free)". */
const FREE_NAME =
  /^free\s|\bfree (?:admission|entry|event|day|night|concert|show|workshop|class|screening|community|movie|film)\b|\(free\)/iu;

export const EVENT_TOPICS: readonly EventTopic[] = [
  {
    slug: "tech",
    label: "Tech & AI",
    heading: "Tech & AI events",
    searchTitle: "Tech & AI Events in Buffalo",
    summary:
      "Developer meetups, AI talks and workshops, security groups, game development nights, and other technology events.",
    matches: (event) =>
      event.relevance?.category === "technology" ||
      has(TECH_TYPE, event.type) ||
      has(TECH_HOST, event.host) ||
      has(TECH_NAME_ACRONYM, event.name) ||
      has(TECH_NAME, event.name),
  },
  {
    slug: "startups",
    label: "Startups",
    heading: "Startup & founder events",
    searchTitle: "Startup & Founder Events in Buffalo",
    summary:
      "Founder meetups, pitch competitions, investor forums, and programs for people starting companies.",
    matches: (event) =>
      event.relevance?.category === "startups" ||
      has(STARTUP_TYPE, event.type) ||
      has(STARTUP_HOST, event.host) ||
      has(STARTUP_NAME, event.name),
  },
  {
    slug: "networking",
    label: "Networking",
    heading: "Networking events",
    searchTitle: "Networking Events in Buffalo, NY",
    summary:
      "Coffee meetups, receptions, and networking nights where Buffalo founders, builders, and professionals meet.",
    matches: (event) =>
      has(NETWORKING_TYPE, event.type) || has(NETWORKING_NAME, event.name),
  },
  {
    slug: "meetups",
    label: "Meetups",
    heading: "Meetups",
    searchTitle: "Buffalo Meetups",
    summary:
      "Recurring community meetups for developers, founders, game makers, and security practitioners.",
    matches: (event) =>
      has(MEETUP_TYPE, event.type) || has(MEETUP_NAME, event.name),
  },
  {
    slug: "workshops",
    label: "Workshops & classes",
    heading: "Workshops & classes",
    searchTitle: "Workshops & Classes in Buffalo",
    summary:
      "Hands-on classes, certification sessions, skill workshops, and webinars you can sign up for.",
    matches: (event) =>
      has(WORKSHOP_WORDS, event.name) ||
      (has(WORKSHOP_WORDS, event.type) && !has(NOT_A_CLASS, event.name)),
  },
  {
    slug: "maker",
    label: "Maker",
    heading: "Maker events",
    searchTitle: "Maker Events & Classes in Buffalo",
    summary:
      "3D printer certifications, Cricut and fabrication classes, and other making events, many at public libraries.",
    matches: (event) =>
      event.relevance?.category === "making" ||
      has(MAKER_WORDS, event.type) ||
      has(MAKER_WORDS, event.name),
  },
  {
    slug: "careers",
    label: "Careers & job fairs",
    heading: "Career fairs & career events",
    searchTitle: "Career Fairs & Career Events in Buffalo",
    summary:
      "Job fairs, research and industry fairs, and career workshops for students and job seekers.",
    matches: (event) =>
      event.relevance?.category === "careers" ||
      has(CAREER_TYPE, event.type) ||
      has(CAREER_NAME, event.name),
  },
  {
    slug: "small-business",
    label: "Small business",
    heading: "Small business events",
    searchTitle: "Small Business Events in Buffalo",
    summary:
      "Legal clinics, advising sessions, and workshops for small business owners and entrepreneurs.",
    matches: (event) =>
      event.relevance?.category === "small-business" ||
      has(SMALL_BUSINESS_TYPE, event.type) ||
      has(SMALL_BUSINESS_HOST, event.host),
  },
  {
    slug: "university-at-buffalo",
    label: "UB events",
    heading: "University at Buffalo events",
    searchTitle: "University at Buffalo (UB) Events",
    summary:
      "Public talks, workshops, fairs, and startup programs hosted by the University at Buffalo and its schools.",
    matches: (event) => has(UB_HOST, event.host.trim()),
  },
  {
    slug: "music",
    label: "Music",
    heading: "Concerts & live music",
    searchTitle: "Concerts & Live Music in Buffalo",
    summary:
      "Orchestra concerts, club shows, recitals, and open mics at Kleinhans, Buffalo Iron Works, campus halls, and other venues.",
    matches: (event) =>
      event.relevance?.category === "music" ||
      has(MUSIC_WORDS, event.type) ||
      has(MUSIC_WORDS, event.name),
  },
  {
    slug: "arts-culture",
    label: "Arts & culture",
    heading: "Arts, theater & museum events",
    searchTitle: "Arts, Theater & Museum Events in Buffalo",
    summary:
      "Theater, Broadway tours, comedy, dance, film, and museum and gallery programs across Buffalo and Western New York.",
    matches: (event) =>
      event.relevance?.category === "arts-culture" ||
      has(ARTS_TYPE, event.type) ||
      has(ARTS_NAME, event.name),
  },
  {
    slug: "family",
    label: "Family & kids",
    heading: "Family & kids events",
    searchTitle: "Family & Kids Events in Buffalo",
    summary:
      "Storytimes, children's museum and zoo programs, LEGO clubs, teen nights, and other things to do with kids.",
    matches: (event) =>
      event.relevance?.category === "family" ||
      has(FAMILY_WORDS, event.type) ||
      has(FAMILY_WORDS, event.audience) ||
      has(FAMILY_WORDS, event.name),
  },
  {
    slug: "festivals",
    label: "Festivals & fairs",
    heading: "Festivals, fairs & celebrations",
    searchTitle: "Festivals, Fairs & Celebrations in Buffalo",
    summary:
      "Festivals, markets, parades, and seasonal celebrations around Buffalo and Western New York.",
    matches: (event) =>
      event.relevance?.category === "festivals" ||
      ((has(FESTIVAL_TYPE, event.type) || has(FESTIVAL_NAME, event.name)) &&
        !has(CAREER_TYPE, event.type) &&
        !has(CAREER_NAME, event.name)),
  },
  {
    slug: "food-drink",
    label: "Food & drink",
    heading: "Food & drink events",
    searchTitle: "Food & Drink Events in Buffalo",
    summary:
      "Tastings, cooking classes and demos, farmers markets, fish fries, and brewery events.",
    matches: (event) =>
      event.relevance?.category === "food-drink" ||
      has(FOOD_WORDS, event.type) ||
      has(FOOD_WORDS, event.name),
  },
  {
    slug: "sports",
    label: "Sports & outdoors",
    heading: "Sports & outdoor events",
    searchTitle: "Sports & Outdoor Events in Buffalo",
    summary:
      "College games, public skating, races, hikes, and nature programs.",
    matches: (event) =>
      event.relevance?.category === "sports-outdoors" ||
      has(SPORTS_TYPE, event.type) ||
      has(SPORTS_NAME, event.name),
  },
  {
    slug: "community",
    label: "Community",
    heading: "Community events",
    searchTitle: "Community Events in Buffalo",
    summary:
      "Town halls, volunteer days, fundraisers, drives, and neighborhood gatherings.",
    matches: (event) =>
      event.relevance?.category === "community" ||
      has(COMMUNITY_TYPE, event.type) ||
      has(COMMUNITY_WORDS, event.name),
  },
  {
    slug: "talks",
    label: "Talks & lectures",
    heading: "Talks, lectures & book clubs",
    searchTitle: "Talks, Lectures & Book Clubs in Buffalo",
    summary:
      "Public lectures, author talks, panels, and book clubs at libraries, campuses, and museums.",
    matches: (event) =>
      event.relevance?.category === "talks-learning" ||
      has(TALK_WORDS, event.type) ||
      has(TALK_WORDS, event.name),
  },
  {
    slug: "library",
    label: "Library programs",
    heading: "Library programs",
    searchTitle: "Library Events in Buffalo & Erie County",
    summary:
      "Storytimes, maker and tech classes, book clubs, and talks at Buffalo & Erie County Public Library branches.",
    matches: (event) => has(LIBRARY_HOST, event.host),
  },
  {
    slug: "free",
    label: "Free",
    heading: "Free events",
    searchTitle: "Free Events in Buffalo",
    summary:
      "Events whose organizer says they are free. Others may be free too; the organizer's page has the price.",
    matches: (event) =>
      event.admission === "free" || has(FREE_NAME, event.name),
  },
];

export function findEventTopic(slug: string): EventTopic | null {
  return EVENT_TOPICS.find((topic) => topic.slug === slug) ?? null;
}

export function eventTopicsFor(event: EventTopicInput): EventTopic[] {
  return EVENT_TOPICS.filter((topic) => topic.matches(event));
}

export function eventTopicPath(slug: EventTopicSlug): string {
  return `/events/topic/${slug}`;
}

/** A topic or week page is worth indexing only with this many events. */
export const MIN_INDEXABLE_TOPIC_EVENTS = 3;

/**
 * The Monday-to-Sunday week containing `today`, a Buffalo calendar day
 * (todayIso already resolves America/New_York).
 */
export function buffaloWeek(today: string): { start: string; end: string } {
  const start = weekStart(today);
  return { start, end: addDays(start, 6) };
}

/**
 * Today and the six days after it. The "this week" page uses a rolling window
 * so it never empties out on a Friday, when people search for the weekend.
 */
export function nextSevenDays(today: string): { start: string; end: string } {
  return { start: today, end: addDays(today, 6) };
}

export type WeekBucket = "this-week" | "next-week" | "later";

export const WEEK_BUCKET_LABELS: Record<WeekBucket, string> = {
  "this-week": "This week",
  "next-week": "Next week",
  later: "Later",
};

export function weekBucket(date: string, today: string): WeekBucket {
  const { end } = buffaloWeek(today);
  if (date <= end) {
    return "this-week";
  }
  return date <= addDays(end, 7) ? "next-week" : "later";
}

function clock(minutes: number): string {
  const hour = Math.floor(minutes / 60) % 24;
  const minute = minutes % 60;
  const suffix = hour >= 12 ? "PM" : "AM";
  return `${hour % 12 || 12}:${String(minute).padStart(2, "0")} ${suffix}`;
}

/**
 * Minutes after midnight the event starts on `date`, as published; null when
 * the source gave no time for that day.
 */
export function eventStartMinutes(
  dateOrCadence: string,
  date: string,
): number | null {
  const timing = parseLocalEventTiming(dateOrCadence, date);
  return timing && timing.startDate >= date ? timing.startMinutes : null;
}

/**
 * The published start time, with the end only when the host stated one;
 * null when the source gave no time.
 */
export function eventTimeLabel(
  dateOrCadence: string,
  date: string,
): string | null {
  const timing = parseLocalEventTiming(dateOrCadence, date);
  if (!timing || timing.startMinutes === null) {
    return null;
  }
  // A run listed after its opening night has no published time for that day.
  if (timing.startDate < date) {
    return null;
  }
  const start = clock(timing.startMinutes);
  const days = dayNumber(timing.endDate) - dayNumber(timing.startDate);
  const endsAnotherDay =
    timing.endMinutes !== null &&
    spansDays(
      timing.startDate,
      timing.endDate,
      (days * 1440 + timing.endMinutes - timing.startMinutes) * 60_000,
      timing.startMinutes,
      timing.endMinutes,
    );
  return !endsAnotherDay &&
    statesEndTime(dateOrCadence) &&
    timing.endMinutes !== null
    ? `${start} to ${clock(timing.endMinutes)}`
    : start;
}

export interface DatedTopicEvent {
  readonly event: PublishedEvent;
  /** The occurrence this row lists. */
  readonly date: string;
}

function byDateThenName(a: DatedTopicEvent, b: DatedTopicEvent): number {
  return (
    a.date.localeCompare(b.date) ||
    a.event.name.localeCompare(b.event.name) ||
    a.event.id.localeCompare(b.event.id)
  );
}

/**
 * The day a list row sits under: the next occurrence, or today for a run
 * already under way, never a day that has passed.
 */
function nextListingDate(event: PublishedEvent, today: string): string | null {
  const date = nextOccurrenceDate(
    event.occurrenceDates,
    event.rangeEndDate,
    today,
  );
  return date && date < today ? today : date;
}

/** Upcoming events in a topic, one row per event at its next occurrence. */
export function upcomingTopicEvents(
  topic: EventTopic,
  events: readonly PublishedEvent[],
  today: string,
): DatedTopicEvent[] {
  return events
    .filter((event) => topic.matches(event))
    .flatMap((event) => {
      const date = nextListingDate(event, today);
      return date ? [{ event, date }] : [];
    })
    .sort(byDateThenName);
}

/** Every public event with an occurrence from today through Sunday. */
export function thisWeekEvents(
  events: readonly PublishedEvent[],
  today: string,
): DatedTopicEvent[] {
  const { end } = nextSevenDays(today);
  return events
    .flatMap((event) => {
      const date = nextListingDate(event, today);
      return date && date <= end ? [{ event, date }] : [];
    })
    .sort(byDateThenName);
}

export function groupByWeek(
  rows: readonly DatedTopicEvent[],
  today: string,
): { bucket: WeekBucket; label: string; rows: DatedTopicEvent[] }[] {
  const buckets: WeekBucket[] = ["this-week", "next-week", "later"];
  return buckets
    .map((bucket) => ({
      bucket,
      label: WEEK_BUCKET_LABELS[bucket],
      rows: rows.filter((row) => weekBucket(row.date, today) === bucket),
    }))
    .filter((group) => group.rows.length > 0);
}

export interface TopicHost {
  readonly organizationId: string;
  readonly name: string;
  readonly eventCount: number;
}

/** Hosts that post this kind of event, most listings first. */
export function topicHosts(rows: readonly DatedTopicEvent[]): TopicHost[] {
  const hosts = new Map<string, { name: string; eventCount: number }>();
  for (const { event } of rows) {
    const current = hosts.get(event.organization.id);
    if (current) {
      current.eventCount += 1;
    } else {
      hosts.set(event.organization.id, {
        name: event.organization.name,
        eventCount: 1,
      });
    }
  }
  return [...hosts.entries()]
    .map(([organizationId, host]) => ({ organizationId, ...host }))
    .sort(
      (a, b) => b.eventCount - a.eventCount || a.name.localeCompare(b.name),
    );
}

/** The newest listing's first appearance, so lastmod moves only on a new event. */
export function newestFirstSeen(
  rows: readonly DatedTopicEvent[],
  firstSeenAt: (event: PublishedEvent) => string | undefined = () => undefined,
): string | undefined {
  return rows
    .map(({ event }) => firstSeenAt(event) ?? event.checkedAt)
    .sort()
    .at(-1);
}

/** The newest source read among the listed events, for sitemap lastModified. */
export function newestCheckedAt(
  rows: readonly DatedTopicEvent[],
): string | undefined {
  return rows
    .map((row) => row.event.checkedAt)
    .sort()
    .at(-1);
}
