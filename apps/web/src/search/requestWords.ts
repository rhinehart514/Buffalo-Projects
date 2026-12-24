/**
 * The words that say what a request asks for. The parser, the date and topic
 * reader, the map search and the follow-up reader all test these, so a word
 * added here is understood by each of them.
 */

function anyOf(words: readonly string[], flags = "iu"): RegExp {
  return new RegExp(`\\b(?:${words.join("|")})\\b`, flags);
}

const JOB_NOUNS = ["jobs?", "roles?", "hiring"];
const APPRENTICES = ["apprentices?", "apprenticeships?"];
const OPENING_NOUNS = [
  ...JOB_NOUNS,
  ...APPRENTICES,
  "careers? at",
  "positions?",
  "openings?",
  "shifts?",
];
const EVENT_NOUN_WORDS = ["events?", "meetups?"];
const CLASS_NOUNS = ["workshops?", "class(?:es)?"];
const PLACE_NOUNS = ["places?", "spaces?", "venues?"];

/** Words that hold a search to one kind of result, as its Type filter. */
export const TYPE_NAMED: ReadonlyArray<
  readonly ["job" | "event" | "place", RegExp]
> = [
  ["job", anyOf([...JOB_NOUNS, ...APPRENTICES, "apply"])],
  ["event", anyOf([...EVENT_NOUN_WORDS, ...CLASS_NOUNS])],
  ["place", anyOf(PLACE_NOUNS)],
];

/**
 * The same words when the Type filter is removed. "workshop", "class" and
 * "apprentice" stay: they say what the thing is, not only its kind.
 */
export const TYPE_WORDS = anyOf(
  [...JOB_NOUNS, "apply", ...EVENT_NOUN_WORDS, ...PLACE_NOUNS],
  "giu",
);

/** A request for paid work, never for something to make or learn. */
export const JOB_OR_SALARY = anyOf([...JOB_NOUNS, "apply", "salary"]);

/** Asks for openings, whether or not a Type filter comes of it. */
export const JOB_WORDS = anyOf(OPENING_NOUNS);
/** On the map, "weekend work" asks for openings too; "after work" doesn't. */
export const JOB_OR_WORK = anyOf([...OPENING_NOUNS, "(?<!after )work"]);

export const PLACE_WORDS = anyOf(PLACE_NOUNS);

const EVENTS_IN_GENERAL = [
  ...EVENT_NOUN_WORDS,
  "meet-ups?",
  "happenings?",
  "things to do",
  "stuff to do",
  "going on",
  "happening",
];
/** Words that ask for events in general, not a topic or a required term. */
export const EVENT_NOUNS = anyOf(EVENTS_IN_GENERAL, "giu");
/** Asks for events: in general, or by naming a kind of event. */
export const EVENT_WORDS = anyOf([
  ...EVENTS_IN_GENERAL,
  "hackathons?",
  "workshops?",
  "concerts?",
  "festivals?",
  "lectures?",
  "mixers?",
  "fairs?",
  "activities",
  "open mics?",
  "pitch (?:nights?|competitions?|events?)",
]);

/** Someone hired to do a thing: "software engineer today" asks for the job. */
export const ROLE_NAMES =
  /\b(?:accountants?|administrators?|aides?|analysts?|architects?|assemblers?|assistants?|associates?|attendants?|bartenders?|bookkeepers?|carpenters?|cashiers?|chefs?|cleaners?|clerks?|consultants?|cooks?|coordinators?|counselors?|custodians?|dentists?|designers?|developers?|directors?|dishwashers?|drivers?|electricians?|engineers?|hygienists?|instructors?|janitors?|laborers?|lawyers?|machinists?|managers?|mechanics?|nurses?|operators?|paralegals?|pharmacists?|plumbers?|programmers?|receptionists?|recruiters?|representatives?|salesperson|secretar(?:y|ies)|servers?|social workers?|specialists?|stockers?|supervisors?|teachers?|technicians?|tellers?|therapists?|welders?)\b/iu;

const FOLLOW_UP_OPENERS = "and|but|what about|how about|only|instead";
const FOLLOW_UP_POINTERS = ["ones", "those", "them"];
/** Ties a request to the turn before it. */
export const FOLLOW_UP = new RegExp(
  `^(?:${FOLLOW_UP_OPENERS})\\b|${anyOf([...FOLLOW_UP_POINTERS, "nearby", "closer"]).source}`,
  "iu",
);
/** What only ties the turns together; "nearby" and "closer" say where. */
export const FOLLOW_UP_WORDS = new RegExp(
  `^\\s*(?:${FOLLOW_UP_OPENERS})\\b|${anyOf(FOLLOW_UP_POINTERS).source}`,
  "giu",
);
