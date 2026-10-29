/**
 * When a person last checked each AI guide's written text and links against
 * its sources. `pnpm seo:freshness` fails once one is older than its limit,
 * so a stale guide shows up in the daily refresh instead of in search
 * results. Change a date only after re-reading the guide and its sources.
 */
export const AI_GUIDE_TEXT_REVIEWED_AT = {
  "/guides/ai-events-buffalo": "2026-10-29",
  "/guides/learn-ai-buffalo": "2026-10-29",
  "/guides/wny-ai-resources": "2026-10-29",
} as const satisfies Record<`/guides/${string}`, string>;

export type AiGuidePath = keyof typeof AI_GUIDE_TEXT_REVIEWED_AT;
