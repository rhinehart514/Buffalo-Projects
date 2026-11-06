import type { BriefMatch } from "./briefMatchContract";
import type { PublicOrganizationOffering } from "./offeringContracts";

import { contentWords } from "@/jobs/projectMatches";
import type { MatchSource } from "@/projects/matchingEvidence";
import { isCredential, skillPattern, type ShownSkill } from "@/projects/skills";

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
  shown: readonly ShownSkill[] = [],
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
      const briefText = `${offering.title}\n${offering.description}\n${offering.audience}`;
      const skill = shown.find(
        (item) =>
          !isCredential(item.skill) &&
          item.evidence.length > 0 &&
          skillPattern(item.skill)?.test(briefText),
      );
      const evidence = skill?.evidence[0];
      const briefQuote = skill
        ? briefText
            .split("\n")
            .find((line) => skillPattern(skill.skill)?.test(line))
        : undefined;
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
      const matchedSource =
        best?.source ??
        (evidence
          ? {
              projectId: evidence.projectId,
              title:
                sources.find(
                  (source) => source.projectId === evidence.projectId,
                )?.title ?? "Your work",
              text: [],
            }
          : null);
      return matchedSource
        ? [
            {
              organizationId,
              organizationName,
              offeringId: offering.id,
              title: offering.title,
              description: offering.description,
              deadline: offering.deadline,
              path: `/app/connect/${encodeURIComponent(organizationId)}?offering=${encodeURIComponent(offering.id)}`,
              projectId: matchedSource.projectId,
              projectTitle: matchedSource.title,
              because: best?.because ?? [skill?.label ?? ""],
              shownSkill:
                skill && evidence && briefQuote
                  ? {
                      label: skill.label,
                      workLine: evidence.line,
                      briefQuote,
                    }
                  : undefined,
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
