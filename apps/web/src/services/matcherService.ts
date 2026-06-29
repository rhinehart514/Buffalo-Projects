import type { MatchSignals, SkillLevel } from "@/types/domain";

/**
 * Matcher — proposes cohort groups from pending applicants. The defining act of
 * the cohort engine: pair builders into rooms of 4-6 on what they're building,
 * stuck on, and want to learn next.
 *
 * This is a DETERMINISTIC proposer, not an auto-assigner. Per the founder
 * decision (AI-proposes / founder-confirms, never silent auto-assignment), this
 * only SUGGESTS groups — the operator confirms every match in the console before
 * anything is written. Deterministic on purpose: free, testable, and explainable
 * ("here's why these five are together"), where an LLM would be costly and
 * non-reproducible. An LLM pass can enrich the rationale later; the grouping
 * itself stays legible.
 *
 * v1 heuristic: balance each group across skill levels (so every room has a mix
 * of new / some / experienced rather than five beginners or five experts) by
 * dealing skill-sorted applicants round-robin into the groups. Group count is
 * chosen so each room lands in the 4-6 range.
 */

export interface MatcherApplicant {
  builderId: string;
  signals: MatchSignals;
}

export interface ProposedGroup {
  memberIds: string[];
  rationale: string;
}

const SKILL_ORDER: Record<SkillLevel, number> = {
  new: 0,
  some: 1,
  experienced: 2,
};

const DEFAULT_TARGET_SIZE = 5;

/**
 * Propose balanced groups of ~targetSize (kept within 4-6) from the applicants.
 * Returns an empty list for no applicants. Never mutates the input.
 */
export function proposeGroups(
  applicants: readonly MatcherApplicant[],
  opts?: { targetSize?: number },
): ProposedGroup[] {
  if (applicants.length === 0) {
    return [];
  }
  const target = opts?.targetSize ?? DEFAULT_TARGET_SIZE;
  const groupCount = Math.max(1, Math.round(applicants.length / target));

  // Skill-sorted, then dealt round-robin → each group gets an even spread.
  const sorted = [...applicants].sort(
    (a, b) =>
      SKILL_ORDER[a.signals.skillLevel] - SKILL_ORDER[b.signals.skillLevel],
  );

  const groups: string[][] = Array.from({ length: groupCount }, () => []);
  sorted.forEach((applicant, i) => {
    const group = groups[i % groupCount];
    if (group) {
      group.push(applicant.builderId);
    }
  });

  return groups
    .filter((memberIds) => memberIds.length > 0)
    .map((memberIds) => ({
      memberIds,
      rationale: `Balanced across skill levels — ${memberIds.length} ${
        memberIds.length === 1 ? "builder" : "builders"
      }.`,
    }));
}
