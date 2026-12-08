import type { Firestore } from "firebase-admin/firestore";

/**
 * Where the project record lives. Every store beside store.ts reads these. Collection names are
 * prefixed so collection-group queries elsewhere (projects, events) never
 * pick these documents up.
 */
export const RECORD_COLLECTIONS = Object.freeze({
  projects: "projectRecords",
  sources: "recordSources",
  events: "recordEvents",
  loops: "recordLoops",
  latest: "recordLatest",
  state: "recordState",
  sourceKeys: "recordSourceKeys",
  agentKeys: "recordAgentKeys",
  cursors: "recordCursors",
  /** What is handed to whom, one document per open item, for one-query inboxes. */
  inbox: "recordInbox",
  runs: "recordRuns",
  /** Which brief version each agent key last read, per project. */
  briefReads: "recordBriefReads",
  /** A fix that worked, kept so it can be applied to every project with the same finding. */
  recipes: "recordRecipes",
  /** Checks the record reruns on a schedule, reopening work when they fail again. */
  watches: "recordWatches",
  /** What changed for whom, one document per person or agent per change, for event-driven agents. */
  signals: "recordSignals",
  /** What a shipped change moved, measured before and after. */
  outcomes: "recordOutcomes",
  /** One piece of work passed along a chain of hands, per project. */
  pipelines: "recordPipelines",
  /** Unlisted links an owner sends so someone can read one project; deleting one takes it back. */
  shareLinks: "recordShareLinks",
  /** Someone asking to work on a project, until an owner answers. */
  joins: "recordJoins",
  /** Apps that sign in to the builder MCP (OAuth clients): a name and redirects, no secret. */
  oauthClients: "recordOAuthClients",
  /** One-time sign-in codes, stored by hash, deleted when traded. */
  oauthCodes: "recordOAuthCodes",
});

/** Storage helpers for the named stores beside this one (recipeStore.ts, ...). */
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
