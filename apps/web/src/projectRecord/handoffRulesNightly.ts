import {
  HANDOFF_LIMITS,
  RECORD_DAYS,
  handoffSchema,
  recordProjectSchema,
  type Handoff,
  type RecordProject,
} from "@buffalo/schema";
import type { Firestore, Transaction } from "firebase-admin/firestore";

import { projectRef, RECORD_COLLECTIONS } from "./collectionsStore";
import { readStoredEvent } from "./eventLogStore";
import {
  ownerFor,
  openRuleAsk,
  ruleDetail,
  ruleMessage,
  runsToday,
  waitedOnName,
} from "./handoffRules";
import {
  parsedHandoffs,
  parseRuns,
  rulesCol,
  runsRef,
  parseSettings,
  type RuleSettings,
} from "./handoffRulesStore";
import { closeQuietAsk, planRuleHandoff, waitedMove } from "./handoffs";
import { readPeople } from "./people";
import { readReadingsAfterCheck } from "./readings";

import { getSiteUrl } from "@/lib/siteOrigin";
import { DAY_MS } from "@/time/duration";

/**
 * The rules that need a clock, run once a night after the sources
 * are read (/api/cron/record-read): a handoff waiting 3 days on someone goes
 * back to who asked, and a project quiet for 14 days asks its owner whether
 * to keep it going (closing that ask once evidence arrives). Only where a
 * rule is on; each write is its own transaction, read again inside it, and
 * counted against the project's daily cap.
 */

function site(): string {
  return getSiteUrl().replace(/\/$/u, "");
}

export interface RulesNight {
  readonly projects: number;
  readonly handedBack: number;
  readonly opened: number;
  readonly closed: number;
}

/** Projects a rule setting covers: its team's projects, or the one project while it is in no team. */
async function projectsOf(
  db: Firestore,
  settings: RuleSettings,
): Promise<string[]> {
  const links = db.collection(RECORD_COLLECTIONS.teamLinks);
  if (settings.scope.kind === "team") {
    const snap = await links
      .where("teamId", "==", settings.scope.id)
      .limit(500)
      .get();
    return snap.docs.map((doc) => doc.id);
  }
  // A project in a team follows its team's rules, not its own.
  const link = await links.doc(settings.scope.id).get();
  return link.exists ? [] : [settings.scope.id];
}

async function openHandoffs(db: Firestore, projectId: string) {
  return parsedHandoffs(
    await db
      .collection(RECORD_COLLECTIONS.handoffs)
      .where("projectId", "==", projectId)
      .where("open", "==", true)
      .limit(HANDOFF_LIMITS.openPerProject)
      .get(),
  );
}

/** Spend one of today's rule actions inside a transaction; false: none left. */
async function spend(
  db: Firestore,
  tx: Transaction,
  projectId: string,
  now: Date,
  key: string | null,
): Promise<(() => void) | null> {
  const ref = runsRef(db, projectId);
  const today = runsToday(parseRuns(await tx.get(ref)), now);
  if (today.count >= HANDOFF_LIMITS.ruleActionsPerDay) {
    return null;
  }
  return () =>
    tx.set(ref, {
      day: today.day,
      count: today.count + 1,
      last: key ? { ...today.last, [key]: now.toISOString() } : today.last,
    });
}

/** The waited rule on one project: each handoff sat 3 days on someone else goes back to who asked. */
export async function handBackWaited(
  db: Firestore,
  projectId: string,
  now: Date,
): Promise<number> {
  const due = (await openHandoffs(db, projectId)).filter(
    (handoff) => waitedMove(handoff, "", RECORD_DAYS.waited, now) !== null,
  );
  if (!due.length) {
    return 0;
  }
  const people = await readPeople(
    due.flatMap((h) => (h.to.kind === "person" ? [h.to.id] : [])),
  );
  let handed = 0;
  for (const candidate of due) {
    const done = await db.runTransaction(async (tx) => {
      const ref = db.collection(RECORD_COLLECTIONS.handoffs).doc(candidate.id);
      const handoff = handoffSchema.safeParse((await tx.get(ref)).data()).data;
      const moved = handoff
        ? waitedMove(
            handoff,
            waitedOnName(handoff.to, people),
            RECORD_DAYS.waited,
            now,
          )
        : null;
      if (!moved) {
        return false;
      }
      const write = await spend(db, tx, projectId, now, null);
      if (!write) {
        return false;
      }
      tx.set(ref, moved);
      write();
      return true;
    });
    handed += Number(done);
  }
  return handed;
}

/** The latest evidence event at a time, written by a source. */
async function evidenceAt(db: Firestore, projectId: string, at: string) {
  const snap = await projectRef(db, projectId)
    .collection(RECORD_COLLECTIONS.events)
    .where("at", "==", at)
    .limit(10)
    .get();
  return (
    snap.docs
      .flatMap((doc) => readStoredEvent(doc.data()) ?? [])
      .find((event) => event.actor.kind === "source") ?? null
  );
}

/**
 * The quiet rule on one project: with no source evidence for 14 days, ask
 * its owner whether to keep it going; an open ask closes once evidence
 * arrives after it. Not on the back burner, never twice in 14 days.
 */
export async function askIfQuiet(
  db: Firestore,
  project: RecordProject,
  turnedOnBy: string,
  now: Date,
): Promise<"opened" | "closed" | null> {
  if (project.status !== "active") {
    return null;
  }
  const readings = await readReadingsAfterCheck(db, project, now, {
    privateSources: true,
  });
  const key = "quiet";
  const open = openRuleAsk(await openHandoffs(db, project.id), key);
  if (open) {
    const last = readings.lastEvidenceAt;
    if (!last || last <= open.createdAt) {
      return null;
    }
    const event = await evidenceAt(db, project.id, last);
    if (!event) {
      return null;
    }
    return db.runTransaction(async (tx) => {
      const ref = db.collection(RECORD_COLLECTIONS.handoffs).doc(open.id);
      const handoff = handoffSchema.safeParse((await tx.get(ref)).data()).data;
      const closed = handoff
        ? closeQuietAsk(handoff, { kind: "evidence", event }, now)
        : null;
      if (!closed) {
        return null;
      }
      tx.set(ref, closed);
      return "closed" as const;
    });
  }
  if (
    readings.sinceEvidence === null ||
    readings.sinceEvidence < RECORD_DAYS.quiet
  ) {
    return null;
  }
  const role = project.members[turnedOnBy];
  const owner = ownerFor(project, turnedOnBy);
  if (!role || role === "viewer" || !owner) {
    return null;
  }
  const people = await readPeople([turnedOnBy]);
  const planned: Handoff = planRuleHandoff({
    projectId: project.id,
    rule: { id: "quiet", key },
    clientId: `rule:quiet:${now.toISOString().slice(0, 10)}`,
    ask: `Keep ${project.name} going or move it to the back burner?`,
    detail: ruleDetail(
      "quiet",
      people[turnedOnBy]?.name ?? "the team's owner",
      `No source has shown progress on ${project.name} for ${readings.sinceEvidence} days. Keep going, or move it to the back burner from the project.`,
      site(),
    ),
    from: { kind: "person", id: turnedOnBy },
    to: { kind: "person", id: owner },
    doneWhen: null,
    message: ruleMessage("quiet", site()),
    now,
  });
  return db.runTransaction(async (tx) => {
    const runs = parseRuns(await tx.get(runsRef(db, project.id)));
    const last = runs?.last[key];
    if (last && now.getTime() - Date.parse(last) < RECORD_DAYS.quiet * DAY_MS) {
      return null;
    }
    const again = openRuleAsk(
      parsedHandoffs(
        await tx.get(
          db
            .collection(RECORD_COLLECTIONS.handoffs)
            .where("projectId", "==", project.id)
            .where("open", "==", true)
            .limit(HANDOFF_LIMITS.openPerProject),
        ),
      ),
      key,
    );
    if (again) {
      return null;
    }
    const write = await spend(db, tx, project.id, now, key);
    if (!write) {
      return null;
    }
    tx.set(db.collection(RECORD_COLLECTIONS.handoffs).doc(planned.id), planned);
    write();
    return "opened" as const;
  });
}

/** Every rule that needs a clock, wherever one is on. */
export async function runHandoffRules(
  db: Firestore,
  now: Date,
): Promise<RulesNight> {
  const snap = await rulesCol(db).limit(2000).get();
  let projects = 0;
  let handedBack = 0;
  let opened = 0;
  let closed = 0;
  for (const doc of snap.docs) {
    const parsed = parseSettings(doc, { kind: "project", id: doc.id });
    const { waited, quiet } = parsed.on;
    if (!waited && !quiet) {
      continue;
    }
    for (const projectId of await projectsOf(db, parsed)) {
      const projectSnap = await projectRef(db, projectId).get();
      const project = recordProjectSchema.safeParse(projectSnap.data()).data;
      if (!project || project.status === "archived") {
        continue;
      }
      projects += 1;
      if (waited) {
        handedBack += await handBackWaited(db, projectId, now);
      }
      if (quiet) {
        const result = await askIfQuiet(db, project, quiet.by, now);
        opened += Number(result === "opened");
        closed += Number(result === "closed");
      }
    }
  }
  return { projects, handedBack, opened, closed };
}
