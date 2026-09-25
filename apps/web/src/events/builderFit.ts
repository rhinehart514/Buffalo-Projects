import type { EventSourceRecord } from "./schema";

import type { ExtractionCache } from "@/services/groundedExtraction";
import {
  decide,
  mapLimited,
  score,
  ScoreAnswerSchema,
  type JevRunner,
  type JevStats,
} from "@/services/jev";

/**
 * How useful an event is to Buffalo builders, 0 to 3. One rubric ranks every
 * published event, so a classified UB event and a curated meetup compare.
 * Jev's expected score orders lists; it is never shown as a fact.
 */
export const builderFitQuestion = score(
  "How useful is this event to Buffalo builders: founders, small business owners, people who build software and technology, and makers?",
  [
    "Not useful: recreation, fitness, worship, performances, lectures on unrelated subjects, health or social services, children's programs.",
    "Marginal: general personal development, academic advising, or basic consumer computer help.",
    "Useful: professional skills, careers, networking, or hands-on technology or making.",
    "Core: founders, startups, running a small business, pitch events, hackathons, makerspaces, or building products.",
  ],
);

/** The record's own typed fields; no dates, which Jev reads poorly. */
export function builderFitRequest(record: EventSourceRecord) {
  return {
    state: {
      name: record.name,
      type: record.type,
      series: record.eventFamily,
      host: record.host,
      venue: record.venue,
      audience: record.audience,
    },
    questions: { builderFit: builderFitQuestion },
  };
}

/**
 * Gives every record a builder-fit score. Classified events already carry one
 * from their relevance decision. Without Jev (and nothing cached) a record
 * keeps the score it was published with last run.
 */
export async function scoreBuilderFit(input: {
  records: readonly EventSourceRecord[];
  previous: readonly EventSourceRecord[];
  run: JevRunner | null;
  cache?: ExtractionCache;
  stats?: JevStats;
}): Promise<{ records: EventSourceRecord[]; unscored: number }> {
  const previousFit = new Map(
    input.previous.map((record) => [record.id, record.builderFit]),
  );
  let unscored = 0;
  const records = await mapLimited(input.records, 6, async (record) => {
    if (record.builderFit !== undefined) {
      return record;
    }
    const answers = await decide(builderFitRequest(record), {
      run: input.run,
      cache: input.cache,
      stats: input.stats,
    });
    const builderFit = answers
      ? ScoreAnswerSchema.parse(answers.builderFit).score
      : previousFit.get(record.id);
    if (builderFit === undefined) {
      unscored += 1;
      return record;
    }
    return { ...record, builderFit };
  });
  return { records, unscored };
}
