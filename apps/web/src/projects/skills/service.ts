// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// SKILLS SERVICE
// The Builder-authorized operations over their own Skills, plus the reader
// projection other contexts use. Evidence is always re-read from current
// WorkEntries, so creating, editing, deleting or re-scoping an entry changes
// the next result without a separate sync step; `refreshBuilderSkills` only
// keeps the derived ledger current for aggregate readers.
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

import type { Firestore } from "firebase-admin/firestore";

import {
  extractSkillEvidence,
  type EntryForSkills,
  type ProjectForSkills,
} from "./extract";
import {
  emptyDecision,
  normalizeAudiences,
  type OwnSkillsView,
  type SkillCommand,
  type ShownSkill,
  type SkillDecision,
} from "./model";
import {
  createSkillRepository,
  ledgerFor,
  SkillCommandError,
  type SkillRepository,
} from "./repository";
import {
  resolveOwnSkills,
  shownSkillsForReader,
  type SkillReader,
  type VouchForSkills,
} from "./resolve";
import { isCredential, skillLabel } from "./vocabulary";

export interface SkillsServiceDependencies {
  database: Firestore;
  readEntries: (uid: string) => Promise<readonly EntryForSkills[]>;
  readProjects: (uid: string) => Promise<readonly ProjectForSkills[]>;
  readVouches: (uid: string) => Promise<readonly VouchForSkills[]>;
  now?: () => Date;
}

export function createSkillsService(
  dependencies: SkillsServiceDependencies,
  repository: SkillRepository = createSkillRepository(dependencies.database),
) {
  const now = () => (dependencies.now?.() ?? new Date()).toISOString();

  async function computeOwnSkills(uid: string): Promise<OwnSkillsView> {
    const [entries, projects, vouches, decisions] = await Promise.all([
      dependencies.readEntries(uid),
      dependencies.readProjects(uid),
      dependencies.readVouches(uid),
      repository.readDecisions(uid),
    ]);
    return resolveOwnSkills({
      evidence: extractSkillEvidence(entries, projects),
      decisions,
      vouches,
      entriesRead: entries.length,
      projectsRead: new Set(
        entries.flatMap((entry) => (entry.projectId ? [entry.projectId] : [])),
      ).size,
    });
  }

  /** Recompute and store the derived ledger; a no-op write when unchanged. */
  async function refreshBuilderSkills(
    uid: string,
  ): Promise<{ view: OwnSkillsView; ledgerChanged: boolean }> {
    const view = await computeOwnSkills(uid);
    const ledgerChanged = await repository.writeLedger(
      uid,
      ledgerFor(view, now()),
    );
    return { view, ledgerChanged };
  }

  /** The Builder's own view: suggestions, Shown skills, undoable dismissals. */
  async function readOwnSkills(uid: string): Promise<OwnSkillsView> {
    return (await refreshBuilderSkills(uid)).view;
  }

  function supportingEntries(view: OwnSkillsView, skill: string): Set<string> {
    const lines = [
      ...(view.suggested.find((item) => item.skill === skill)?.evidence ?? []),
      ...(view.shown.find((item) => item.skill === skill)?.evidence ?? []),
    ];
    return new Set(lines.map((line) => line.entryId));
  }

  function knownEntries(view: OwnSkillsView, skill: string): Set<string> {
    const ids = supportingEntries(view, skill);
    for (const line of view.dismissed) {
      if (line.skill === skill) {
        ids.add(line.entryId);
      }
    }
    return ids;
  }

  async function applySkillCommand(
    uid: string,
    command: SkillCommand,
  ): Promise<OwnSkillsView> {
    if (isCredential(command.skill)) {
      throw new SkillCommandError(
        `${skillLabel(command.skill)} is a credential. Work can show a skill, not a license or certification.`,
        422,
      );
    }
    const before = await computeOwnSkills(uid);
    const at = now();
    const base = (current: SkillDecision | null) =>
      current ?? emptyDecision(command.skill, at);

    switch (command.action) {
      case "confirm": {
        if (supportingEntries(before, command.skill).size === 0) {
          throw new SkillCommandError(
            "No line in your work shows this skill yet.",
            409,
          );
        }
        await repository.updateDecision(uid, command.skill, (current) => {
          const decision = base(current);
          return {
            ...decision,
            confirmedAt: decision.confirmedAt ?? at,
            updatedAt: at,
          };
        });
        break;
      }
      case "unconfirm": {
        await repository.updateDecision(uid, command.skill, (current) => ({
          ...base(current),
          confirmedAt: null,
          audiences: [],
          updatedAt: at,
        }));
        break;
      }
      case "dismiss": {
        if (!knownEntries(before, command.skill).has(command.entryId)) {
          throw new SkillCommandError(
            "That entry doesn't show this skill.",
            404,
          );
        }
        await repository.updateDecision(uid, command.skill, (current) => {
          const decision = base(current);
          return {
            ...decision,
            dismissedEntryIds: [
              ...new Set([...decision.dismissedEntryIds, command.entryId]),
            ].sort(),
            updatedAt: at,
          };
        });
        break;
      }
      case "undismiss": {
        await repository.updateDecision(uid, command.skill, (current) => {
          const decision = base(current);
          return {
            ...decision,
            dismissedEntryIds: decision.dismissedEntryIds.filter(
              (id) => id !== command.entryId,
            ),
            updatedAt: at,
          };
        });
        break;
      }
      case "set-audiences": {
        if (!before.shown.some((item) => item.skill === command.skill)) {
          throw new SkillCommandError(
            "Confirm this skill before choosing who sees it.",
            409,
          );
        }
        await repository.updateDecision(uid, command.skill, (current) => {
          const decision = base(current);
          return {
            ...decision,
            audiences: normalizeAudiences(command.audiences),
            updatedAt: at,
          };
        });
        break;
      }
    }
    return readOwnSkills(uid);
  }

  /**
   * The Shown skills `reader` may see for `builderId`, rechecking every
   * supporting line's current visibility. The caller has already verified
   * that the reader belongs to the claimed audience (e.g. is one of the
   * Project's people or members of the Builder's room).
   */
  async function readShownSkills(
    builderId: string,
    reader: SkillReader,
  ): Promise<ShownSkill[]> {
    const view = await computeOwnSkills(builderId);
    return shownSkillsForReader(view.shown, reader);
  }

  return {
    readOwnSkills,
    applySkillCommand,
    refreshBuilderSkills,
    readShownSkills,
    readLedger: repository.readLedger,
  };
}
export type SkillsService = ReturnType<typeof createSkillsService>;
