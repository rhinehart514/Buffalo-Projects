import { recordProjectSchema, type RecordProject } from "@buffalo/schema";
import type { Firestore, Transaction } from "firebase-admin/firestore";

import { RecordRuleBroken } from "./core";

/**
 * Where the project record lives. Every store beside store.ts reads these. Collection names are
 * prefixed so collection-group queries elsewhere (projects, events) never
 * pick these documents up.
 */
export const RECORD_COLLECTIONS = Object.freeze({
  projects: "projectRecords",
  boards: "recordSharedBoards",
  boardAccess: "recordBoardAccess",
  sources: "recordSources",
  events: "recordEvents",
  /** Open items from before 12/12: stored only, deleted with their project. */
  loops: "recordLoops",
  latest: "recordLatest",
  state: "recordState",
  sourceKeys: "recordSourceKeys",
  agentKeys: "recordAgentKeys",
  /** What each agent called through the builder MCP, under its person; server-only, kept 30 days. */
  agentCalls: "recordAgentCalls",
  cursors: "recordCursors",
  /** Work handed to someone before 12/12: stored only, deleted with them or the project. */
  inbox: "recordInbox",
  /** Which brief version each agent read before 12/12: stored only, deleted with the project. */
  briefReads: "recordBriefReads",
  /** What changed for whom, one document per person per change, for the notices email. */
  signals: "recordSignals",
  /** Unlisted links an owner sends so someone can read one project; deleting one takes it back. */
  shareLinks: "recordShareLinks",
  /** Work handed between people and agents on a project, A2A task-shaped. */
  handoffs: "recordHandoffs",
  /**
   * What each person (or their agent) finished, one private line per
   * completed handoff; deleted with their account.
   */
  delivered: "recordDelivered",
  /**
   * How many asks one person handed outside their projects on one day,
   * counted in the same write; named by a hash, holding no account id.
   */
  outsideBudget: "recordOutsideBudget",
  /** Someone asking to work on a project, until an owner answers. */
  joins: "recordJoins",
  /** Jobs, events and funding its people added, under the project; names nobody. */
  added: "recordAdded",
  /** Dated photos its people added: whose, the day and a line; the file is in storage. */
  photos: "recordPhotos",
  /** Apps that sign in to the builder MCP (OAuth clients): a name and redirects, no secret. */
  oauthClients: "recordOAuthClients",
  /** One-time sign-in codes, stored by hash, deleted when traded. */
  oauthCodes: "recordOAuthCodes",
  /**
   * Read-only keys a builder brought for a source, sealed; read only by the
   * nightly reader, never sent to a browser or an agent. One per source.
   */
  sourceSecrets: "recordSourceSecrets",
  /** Where a forked project came from, one document per fork, keyed by the fork's id. */
  lineage: "recordLineage",
  /** Who a project's removals and deletion passed to once its starter left, by the project's id. */
  starters: "recordStarters",
  /** An owner's opt-in card for a project, behind PROJECT_CARDS_OPEN. */
  cards: "recordCards",
  /** A project's order page, by the project's id, behind ORDER_PAGES_OPEN. Server-only. */
  orderPages: "recordOrderPages",
  /** Orders sent to a page, with the buyer's name and contact; server-only, deleted 60 days after they end. */
  orders: "recordOrders",
  /** What a project's people asked the scout to look for, by the project's id, behind PROJECT_SCOUT_OPEN. Names nobody. */
  scouts: "recordScouts",
  /** Who someone on a project asked, and what came back; server-only, deleted with them or the project. */
  scoutAnswers: "recordScoutAnswers",
  /** Where a person's agent app asked to be called when something is new: its address, sealed secret and place. Server-only. */
  eventCalls: "recordEventCalls",
  /** Which Team a project is in, one document per project, by its id; deleted with the project. */
  teamLinks: "recordTeamLinks",
  /**
   * Which handoff rules are on, one document per team or per project
   * in no team; server-only. Who turned each on is removed with their account.
   */
  handoffRules: "recordHandoffRules",
  /** Standing routes: asks of one kind go to one person or agent, once a person confirmed it. */
  handoffRoutes: "recordHandoffRoutes",
  /** What rules did on a project today, and when each key last opened, for the daily cap. */
  handoffRuleRuns: "recordHandoffRuleRuns",
  /** What an agent asked its person to turn on or confirm, beside the handoff that asks, by its id. */
  handoffRuleAsks: "recordHandoffRuleAsks",
});

/** Storage helpers for the named stores beside this one (signalStore.ts, ...). */
export function projectRef(db: Firestore, projectId: string) {
  return db.collection(RECORD_COLLECTIONS.projects).doc(projectId);
}
export function child(
  db: Firestore,
  projectId: string,
  collection: string,
  id: string,
) {
  return projectRef(db, projectId).collection(collection).doc(id);
}

/**
 * A project, inside `tx` when one is given; null only when there isn't one.
 * A read that failed throws, so it is never taken for a project that is gone.
 * (No duck-typing: the app's Firestore is a lazy proxy that answers no `in`
 * checks.)
 */
export async function findProject(
  db: Firestore,
  projectId: string,
  tx?: Transaction,
): Promise<RecordProject | null> {
  const ref = projectRef(db, projectId);
  const snap = tx ? await tx.get(ref) : await ref.get();
  return snap.exists ? recordProjectSchema.parse(snap.data()) : null;
}

/** A project someone asked for by id: not there is the caller's mistake to hear about. */
export async function loadProject(
  db: Firestore,
  projectId: string,
  tx?: Transaction,
): Promise<RecordProject> {
  const project = await findProject(db, projectId, tx);
  if (!project) {
    throw new RecordRuleBroken("not-found", "Project is unavailable");
  }
  return project;
}
