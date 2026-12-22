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
    /\b(?:tech|technology|ai|developers?|coding|software|hackathons?|programming)\b/u,
    "tech",
  ],
  [
    /\b(?:startups?|founders?|entrepreneurs?|entrepreneurship|pitch)\b/u,
    "startups",
  ],
  [/\b(?:networking|mixers?)\b/u, "networking"],
  [/\b(?:workshops?|classes)\b/u, "workshops"],
  [/\b(?:maker|makers|makerspace)\b/u, "maker"],
  [/\b(?:careers?|job fairs?|career fairs?)\b/u, "careers"],
  [/\b(?:small business|small businesses)\b/u, "small-business"],
  [/\b(?:music|concerts?|live music)\b/u, "music"],
  [/\b(?:arts?|culture|cultural)\b/u, "arts-culture"],
  [/\b(?:family|kids|children)\b/u, "family"],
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
