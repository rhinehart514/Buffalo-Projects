// Combines the Builder's decisions with evidence re-read from their current
// WorkEntries. Nothing here trusts a stored copy of evidence: an
// edited line, a deleted entry or an entry made private changes the result on
// the next read.

import {
  type DismissedSkillLine,
  type OwnSkillsView,
  type ShownSkill,
  type SkillAudience,
  type SkillDecision,
  type SkillEvidenceLine,
  type SuggestedSkill,
} from "./model";
import { isCredential, skillLabel } from "./vocabulary";

function byStrongestLine(a: SkillEvidenceLine, b: SkillEvidenceLine): number {
  if (a.support !== b.support) {
    return a.support === "work-line" ? -1 : 1;
  }
  return (
    b.occurredAt.localeCompare(a.occurredAt) ||
    a.entryId.localeCompare(b.entryId) ||
    a.start - b.start
  );
}

function groupBySkill(
  evidence: readonly SkillEvidenceLine[],
): Map<string, SkillEvidenceLine[]> {
  const groups = new Map<string, SkillEvidenceLine[]>();
  for (const line of evidence) {
    if (isCredential(line.skill)) {
      continue;
    }
    const group = groups.get(line.skill) ?? [];
    group.push(line);
    groups.set(line.skill, group);
  }
  for (const group of groups.values()) {
    group.sort(byStrongestLine);
  }
  return groups;
}

export interface ResolveOwnSkillsInput {
  evidence: readonly SkillEvidenceLine[];
  decisions: readonly SkillDecision[];
  entriesRead: number;
  projectsRead: number;
}

/** Everything the Builder sees about their own Skills. */
export function resolveOwnSkills(input: ResolveOwnSkillsInput): OwnSkillsView {
  const bySkill = groupBySkill(input.evidence);
  const decisions = new Map(
    input.decisions.map((decision) => [decision.skill, decision]),
  );
  const skills = new Set([...bySkill.keys(), ...decisions.keys()]);

  const suggested: SuggestedSkill[] = [];
  const shown: ShownSkill[] = [];
  const dismissed: DismissedSkillLine[] = [];
  const unsupported: OwnSkillsView["unsupported"] = [];

  for (const skill of skills) {
    if (isCredential(skill)) {
      continue;
    }
    const label = skillLabel(skill);
    const lines = bySkill.get(skill) ?? [];
    const decision = decisions.get(skill);
    const dismissedIds = new Set(decision?.dismissedEntryIds ?? []);
    const active = lines.filter((line) => !dismissedIds.has(line.entryId));

    for (const entryId of decision?.dismissedEntryIds ?? []) {
      dismissed.push({
        skill,
        label,
        entryId,
        line: lines.find((line) => line.entryId === entryId)?.line ?? null,
      });
    }

    if (decision?.confirmedAt) {
      if (active.length === 0) {
        unsupported.push({ skill, label });
        continue;
      }
      shown.push({
        skill,
        label,
        strength: "shown",
        confirmedAt: decision.confirmedAt,
        audiences: decision.audiences,
        evidence: active,
        vouches: [],
      });
    } else if (active.length > 0) {
      suggested.push({ skill, label, evidence: active });
    }
  }

  shown.sort(
    (a, b) =>
      b.evidence.length - a.evidence.length || a.label.localeCompare(b.label),
  );
  suggested.sort(
    (a, b) =>
      b.evidence.length - a.evidence.length ||
      (b.evidence[0]?.occurredAt ?? "").localeCompare(
        a.evidence[0]?.occurredAt ?? "",
      ) ||
      a.label.localeCompare(b.label),
  );
  dismissed.sort(
    (a, b) =>
      a.label.localeCompare(b.label) || a.entryId.localeCompare(b.entryId),
  );

  return {
    suggested,
    shown,
    dismissed,
    unsupported,
    entriesRead: input.entriesRead,
    projectsRead: input.projectsRead,
  };
}

/**
 * Who is reading a Builder's Shown skills. Every reader other than the
 * Builder carries `visibleProjectIds`: the Projects that reader may see
 * (from `resolveVisibleProjectIds` or the Project's own authority check).
 * The caller authenticates the reader; this module decides what they see.
 */
export type SkillReader =
  | { kind: "self" }
  | {
      kind: "public";
      visibleProjectIds: ReadonlySet<string>;
      /** Verified membership in the Builder's projects or room, never supplied by the client. */
      community?: boolean;
    };

export function audienceIncludes(
  audiences: readonly SkillAudience[],
  reader: SkillReader,
): boolean {
  return (
    reader.kind === "self" ||
    audiences.some(
      (audience) =>
        audience.kind === "profile" ||
        (audience.kind === "community" && reader.community === true),
    )
  );
}

/** Whether this reader may see this line right now. */
export function evidenceVisibleTo(
  line: SkillEvidenceLine,
  reader: SkillReader,
): boolean {
  if (reader.kind === "self") {
    return true;
  }
  if (line.entryVisibility !== "public") {
    return false;
  }
  if (line.projectId === null) {
    return true;
  }
  return reader.visibleProjectIds.has(line.projectId);
}

/**
 * The Shown skills a reader may see: the Builder chose that reader's
 * audience, and at least one supporting line is visible to that reader now.
 * Other readers never learn who else a Skill is shared with.
 */
export function shownSkillsForReader(
  shown: readonly ShownSkill[],
  reader: SkillReader,
): ShownSkill[] {
  if (reader.kind === "self") {
    return [...shown];
  }
  return shown.flatMap((skill) => {
    if (!audienceIncludes(skill.audiences, reader)) {
      return [];
    }
    const evidence = skill.evidence.filter((line) =>
      evidenceVisibleTo(line, reader),
    );
    if (evidence.length === 0) {
      return [];
    }
    return [
      {
        ...skill,
        audiences: [],
        evidence,
        vouches: [],
        strength: "shown",
      },
    ];
  });
}
