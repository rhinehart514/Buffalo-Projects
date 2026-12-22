import { eventTopicsFor, type EventTopicInput } from "./topics";

/**
 * Which events are for builders: people building a product or a company. A
 * plain rule over the topics an event already has and the words its own
 * source used, so everyone sees the same answer and it holds for events
 * published before any re-scoring.
 */

/** Building a company or technology, and running the business. */
const CORE_TOPICS = new Set(["startups", "tech", "small-business"]);

/**
 * Making with a workshop's tools, by the event's name or its host. The
 * `maker` topic is wider: it holds every craft program (knitting, crochet,
 * button making), and those are not builder events.
 */
const WORKSHOP_MAKING =
  /\b(?:maker ?space|hacker ?space|fab ?lab|fabrication|3d print\w*|laser cut\w*|cnc|soldering|electronics|arduino|raspberry pi|woodworking|robotics)\b/iu;

/**
 * Where people who build meet each other, unless it is a gallery's or a
 * school show's reception or one of a library's many groups ("No Name NA
 * Meeting" is a meetup too).
 */
const MEETING_TOPICS = new Set(["networking", "meetups"]);
const OTHER_MEETINGS = new Set(["arts-culture", "music", "family", "library"]);

/**
 * How close an event is to building: 0 for startups, tech and business, 1
 * for professional meetups and workshop making, null when it isn't for builders.
 */
export function builderRank(event: EventTopicInput): 0 | 1 | null {
  const topics = eventTopicsFor(event).map((topic) => topic.slug);
  if (topics.some((slug) => CORE_TOPICS.has(slug))) {
    return 0;
  }
  if (
    WORKSHOP_MAKING.test(event.name) ||
    WORKSHOP_MAKING.test(event.host) ||
    (topics.some((slug) => MEETING_TOPICS.has(slug)) &&
      !topics.some((slug) => OTHER_MEETINGS.has(slug)))
  ) {
    return 1;
  }
  return null;
}

export function isForBuilders(event: EventTopicInput): boolean {
  return builderRank(event) !== null;
}
