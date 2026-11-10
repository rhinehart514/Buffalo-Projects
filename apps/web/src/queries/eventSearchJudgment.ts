
import type { EventSearchCriteria } from "../events/searchContract";
import {
  type JevRunner,
} from "../lib/jevContract";

import {
  interpretSearchRequest,
  judgeSearchCandidates,
} from "./searchJudgment";

export type { EventSearchCriteria } from "../events/searchContract";
export interface PublicEventCandidate {
  url: string;
  date: string;
  title: string;
  organizer?: string;
  description?: string;
  sourceId?: string;
}

/**
 * Only structured criteria, the person's own addressed message when the caller
 * permits it, and allowlisted public facts reach the provider.
 */
export async function judgeEventSearch(
  criteria: EventSearchCriteria,
  candidates: readonly PublicEventCandidate[],
  run: JevRunner,
  message?: string,
): Promise<string[]> {
  const described = [
    criteria.topic === "tech" ? "technology" : criteria.topic,
    "events",
    criteria.reference ? `similar to ${criteria.reference.title}` : "",
    criteria.purpose?.replaceAll("-", " ") ?? "",
    criteria.admission ?? "",
    criteria.format ?? "",
  ]
    .filter(Boolean)
    .join(" ");
  if (!message) {
    const meaning = await interpretSearchRequest(
      { request: described, earlierTurns: [] },
      run,
    );
    if (
      meaning.goal === "make" ||
      meaning.layers.find((layer) => layer.value === "event")?.outcome ===
        "reject"
    ) {
      return [];
    }
  }
  const request = message ? message.slice(0, 1000) : described;
  const judgments = await judgeSearchCandidates(
    {
      request,
      from: criteria.from,
      to: criteria.to,
      ...(criteria.reference
        ? {
            reference: {
              title: criteria.reference.title,
              organizer: criteria.reference.organizer,
              description: criteria.reference.description,
              tags: criteria.reference.tags,
            },
          }
        : {}),
    },
    candidates.map((candidate) => ({
      published: {
        title: candidate.title.slice(0, 250),
        organizer: candidate.organizer?.slice(0, 150) ?? null,
        description: candidate.description?.slice(0, 600) ?? null,
        date: candidate.date,
      },
      checks: [],
    })),
    run,
  );
  return candidates
    .map((candidate, index) => ({ candidate, judgment: judgments[index] }))
    .filter((row) => row.judgment && row.judgment.relevance.score >= 0.6)
    .sort(
      (a, b) =>
        (b.judgment?.relevance.score ?? 0) - (a.judgment?.relevance.score ?? 0),
    )
    .map((row) => row.candidate.url + ":" + row.candidate.date);
}
