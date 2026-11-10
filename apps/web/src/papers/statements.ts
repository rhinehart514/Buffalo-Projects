import { holds, PAPER_WORDS, type Papers } from "./contracts";

import type { Statement } from "@/record/statements";

/**
 * What a person's papers put on their Record. Each is their own word. A paper
 * that has run out stays on the Record, marked as no longer holding.
 */
export function papersStatements(
  papers: Papers,
  about: string,
  todayIso: string,
): Statement[] {
  return papers.papers.map((paper) => {
    const at = Date.parse(paper.saidAt);
    const good = holds(paper, todayIso);
    const name = PAPER_WORDS[paper.kind].name;
    return {
      id: `papers#${paper.kind}`,
      about,
      says: good
        ? `Holds: ${name}${paper.goodUntil ? `, good until ${paper.goodUntil}` : ""}.`
        : `${name} ran out ${paper.goodUntil}.`,
      source: "you",
      kind: "paper",
      standsBehind: "You",
      saidAt: at,
      checkedAt: at,
      holds: good,
    };
  });
}
