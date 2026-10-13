// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// SKILL PERSISTENCE
// builders/{uid}/skillDecisions/{encodeURIComponent(skill)}: the Builder's
//   decisions (confirm, "Not me", audiences). The only stored truth.
// builders/{uid}/skillLedger/current: a derived index of current Shown skills
//   for server-side aggregate readers. Rebuilt from WorkEntries; never read
//   as evidence and never trusted for visibility.
// Firestore rules deny every client; only these server paths touch them.
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

import { createHash } from "node:crypto";

import type { Firestore } from "firebase-admin/firestore";
import { z } from "zod";

import {
  skillDecisionSchema,
  type OwnSkillsView,
  type SkillDecision,
} from "./model";

import { isBuilderAccountDisabled } from "@/domain/builderStatus";

export const SKILL_DECISIONS = "skillDecisions";
export const SKILL_LEDGER = "skillLedger";

export function decisionDocumentId(skill: string): string {
  return encodeURIComponent(skill);
}

export class SkillCommandError extends Error {
  constructor(
    message: string,
    readonly status: 403 | 404 | 409 | 422,
  ) {
    super(message);
    this.name = "SkillCommandError";
  }
}

/** The derived index for aggregate readers. Counts come only from here plus a fresh visibility check. */
export const skillLedgerSchema = z
  .object({
    version: z.literal(1),
    /** Confirmed Skills that a current line still supports; for array-contains queries. */
    shownSkills: z.array(z.string()),
    shown: z.array(
      z
        .object({
          skill: z.string(),
          strength: z.enum(["shown", "vouched"]),
          audienceKinds: z.array(z.string()),
          entryIds: z.array(z.string()),
          /** Whether any supporting line is on a public WorkEntry right now. */
          hasPublicEvidence: z.boolean(),
        })
        .strict(),
    ),
    suggestedCount: z.number().int().nonnegative(),
    fingerprint: z.string(),
    refreshedAt: z.string(),
  })
  .strict();
export type SkillLedger = z.infer<typeof skillLedgerSchema>;

export function ledgerFor(view: OwnSkillsView, now: string): SkillLedger {
  const shown = view.shown.map((skill) => ({
    skill: skill.skill,
    strength: skill.strength,
    audienceKinds: [
      ...new Set(skill.audiences.map((audience) => audience.kind)),
    ].sort(),
    entryIds: [...new Set(skill.evidence.map((line) => line.entryId))].sort(),
    hasPublicEvidence: skill.evidence.some(
      (line) => line.entryVisibility === "public",
    ),
  }));
  shown.sort((a, b) => a.skill.localeCompare(b.skill));
  const content = {
    shownSkills: shown.map((skill) => skill.skill),
    shown,
    suggestedCount: view.suggested.length,
  };
  const fingerprint = createHash("sha256")
    .update(JSON.stringify(content))
    .digest("hex");
  return { version: 1, ...content, fingerprint, refreshedAt: now };
}

export function createSkillRepository(database: Firestore) {
  const builder = (uid: string) => database.collection("builders").doc(uid);
  const decisions = (uid: string) => builder(uid).collection(SKILL_DECISIONS);
  const ledger = (uid: string) =>
    builder(uid).collection(SKILL_LEDGER).doc("current");

  async function readDecisions(uid: string): Promise<SkillDecision[]> {
    const snapshot = await decisions(uid).get();
    return snapshot.docs.flatMap((document) => {
      const parsed = skillDecisionSchema.safeParse(document.data());
      if (!parsed.success) {
        console.error("[skills] ignored malformed skill decision", {
          documentId: document.id,
        });
        return [];
      }
      return [parsed.data];
    });
  }

  /**
   * Read-modify-write one decision in a transaction that also rechecks the
   * Builder's account, so a suspended account cannot change its claims.
   */
  async function updateDecision(
    uid: string,
    skill: string,
    change: (current: SkillDecision | null) => SkillDecision,
  ): Promise<SkillDecision> {
    return database.runTransaction(async (transaction) => {
      const account = await transaction.get(builder(uid));
      if (!account.exists || isBuilderAccountDisabled(account.data() ?? {})) {
        throw new SkillCommandError(
          "Builder not found or account is disabled",
          403,
        );
      }
      const ref = decisions(uid).doc(decisionDocumentId(skill));
      const snapshot = await transaction.get(ref);
      const parsed = snapshot.exists
        ? skillDecisionSchema.safeParse(snapshot.data())
        : null;
      const next = skillDecisionSchema.parse(
        change(parsed?.success ? parsed.data : null),
      );
      transaction.set(ref, next);
      return next;
    });
  }

  /** Recheck account lifecycle with the write so a delayed refresh cannot outlive deletion. */
  async function writeLedger(uid: string, next: SkillLedger): Promise<boolean> {
    return database.runTransaction(async (transaction) => {
      const account = await transaction.get(builder(uid));
      if (!account.exists || isBuilderAccountDisabled(account.data() ?? {})) {
        return false;
      }
      const ref = ledger(uid);
      const current = await transaction.get(ref);
      const parsed = current.exists
        ? skillLedgerSchema.safeParse(current.data())
        : null;
      if (parsed?.success && parsed.data.fingerprint === next.fingerprint) {
        return false;
      }
      transaction.set(ref, next);
      return true;
    });
  }

  async function readLedger(uid: string): Promise<SkillLedger | null> {
    const snapshot = await ledger(uid).get();
    if (!snapshot.exists) {
      return null;
    }
    const parsed = skillLedgerSchema.safeParse(snapshot.data());
    return parsed.success ? parsed.data : null;
  }

  return { readDecisions, updateDecision, writeLedger, readLedger };
}
export type SkillRepository = ReturnType<typeof createSkillRepository>;
