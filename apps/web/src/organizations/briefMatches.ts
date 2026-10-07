import { z } from "zod";

import type { PublicOrganizationOffering } from "./offeringContracts";

import { contentWords, type MatchSource } from "@/jobs/projectMatches";

export const briefMatchSchema = z.object({
  organizationId: z.string(),
  organizationName: z.string(),
  offeringId: z.string(),
  title: z.string(),
  description: z.string(),
  deadline: z.string().nullable(),
  path: z.string().startsWith("/app/connect/"),
  projectId: z.string().nullable(),
  projectTitle: z.string(),
  because: z.array(z.string()),
});
export const briefMatchesResponseSchema = z.object({
  matches: z.array(briefMatchSchema),
});
export type BriefMatch = z.infer<typeof briefMatchSchema>;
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
    .slice(0, limit);
}
