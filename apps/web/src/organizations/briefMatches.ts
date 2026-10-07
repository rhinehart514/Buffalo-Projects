import type { BriefMatch } from "./briefMatchContract";
import type { PublicOrganizationOffering } from "./offeringContracts";

import { contentWords, type MatchSource } from "@/jobs/projectMatches";

export interface PublishedBrief {
  organizationId: string;
  organizationName: string;
  offering: PublicOrganizationOffering;
}

/** Text overlap is a reason to inspect a brief, never acceptance or eligibility. */
export function matchBriefs(
  sources: readonly MatchSource[],
  briefs: readonly PublishedBrief[],
  now = Date.now(),
  limit = 4,
): BriefMatch[] {
  const readable = sources.map((source) => ({
    source,
    words: new Set(contentWords(source.text.filter(Boolean).join(" "))),
  }));
  const scored = briefs.flatMap(
    ({ organizationId, organizationName, offering }) => {
      if (
        offering.kind !== "project" ||
        (offering.deadline && !(Date.parse(offering.deadline) > now))
      ) {
        return [];
      }
      const words = contentWords(
        `${offering.title} ${offering.description} ${offering.audience}`,
      );
      let best: { source: MatchSource; because: string[] } | null = null;
      for (const { source, words: ownWords } of readable) {
        const because = words.filter((word) => ownWords.has(word));
        if (
          because.length >= 2 &&
          (!best || because.length > best.because.length)
        ) {
          best = { source, because };
        }
      }
      return best
        ? [
            {
              organizationId,
              organizationName,
              offeringId: offering.id,
              title: offering.title,
              description: offering.description,
              deadline: offering.deadline,
              path: `/app/connect/${encodeURIComponent(organizationId)}?offering=${encodeURIComponent(offering.id)}`,
              projectId: best.source.projectId,
              projectTitle: best.source.title,
              because: best.because,
            },
          ]
        : [];
    },
  );
  return scored
    .sort(
      (a, b) =>
        b.because.length - a.because.length || a.title.localeCompare(b.title),
    )
    .slice(0, limit)
    .map((match) => ({ ...match, because: match.because.slice(0, 3) }));
}
