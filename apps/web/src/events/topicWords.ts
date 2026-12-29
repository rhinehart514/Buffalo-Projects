import type { EVENT_TOPIC_SLUGS } from "@buffalo/schema";

type EventTopicSlug = (typeof EVENT_TOPIC_SLUGS)[number];

/**
 * Words that name a topic, for a search typed in plain language. Only words
 * with one clear topic are here.
 */
export const EVENT_TOPIC_WORDS: ReadonlyArray<
  readonly [RegExp, EventTopicSlug]
> = [
  [
    /\b(?:tech|technology|ai|developers?|coders?|coding|software|hackathons?|hackers?|programming|programmers?)\b/u,
    "tech",
  ],
  [
    /\b(?:startups?|founders?|co-?founders?|entrepreneurs?|entrepreneurship|pitch)\b/u,
    "startups",
  ],
  [/\b(?:networking|mixers?)\b/u, "networking"],
  [/\b(?:workshops?|classes)\b/u, "workshops"],
  [/\b(?:maker|makers|makerspace|hands.on)\b/u, "maker"],
  [/\b(?:careers?|job fairs?|career fairs?)\b/u, "careers"],
  [/\b(?:small business|small businesses)\b/u, "small-business"],
  [
    /\b(?:music|concerts?|live music|bands?|musicians?|drummers?|singers?|guitarists?|bassists?|jazz|karaoke|open mics?)\b/u,
    "music",
  ],
  [
    /\b(?:arts?|artists?|culture|cultural|galler(?:y|ies)|theat(?:er|re)|painters?)\b/u,
    "arts-culture",
  ],
  [/\b(?:family|families|kids?|children|toddlers?)\b/u, "family"],
  [/\b(?:festivals?|fairs?)\b/u, "festivals"],
  [/\b(?:food|drinks?)\b/u, "food-drink"],
  [/\b(?:sports|outdoors?)\b/u, "sports"],
  [/\b(?:talks?|lectures?)\b/u, "talks"],
  [/\b(?:library|libraries)\b/u, "library"],
  [/\bfree\b/u, "free"],
];

/** The topics a plain-language request names, such as "hackathons" for tech. */
export function topicsNamedIn(text: string): EventTopicSlug[] {
  const lower = text.toLocaleLowerCase("en-US");
  return EVENT_TOPIC_WORDS.flatMap(([pattern, slug]) =>
    pattern.test(lower) ? [slug] : [],
  );
}
