import {
  recordEventSchema,
  recordSourceSchema,
  recordStageSchema,
  type ProofPreview,
  type RecordProject,
  type SignedProof,
  type SourceKind,
} from "@buffalo/schema";
import type { Firestore } from "firebase-admin/firestore";

import {
  authorize,
  foldState,
  sha256,
  sourceKey,
  type ActorGrant,
} from "./core";
import { buildProof, type BuiltProof } from "./proof";
import { loadProject, projectRef, RECORD_COLLECTIONS } from "./store";

import { publicProfilesOpen } from "@/domain/publicProfiles";

/**
 * Reads behind proof. Anyone may read a public Project's proof while public
 * pages are open; its owners and their agents see what it would show, and
 * what it leaves out, whatever its visibility.
 */

const RECENT_EVENTS = 200;

async function built(
  db: Firestore,
  project: RecordProject,
  now: Date,
): Promise<BuiltProof> {
  const base = projectRef(db, project.id);
  const [sources, recent, latest] = await Promise.all([
    base.collection(RECORD_COLLECTIONS.sources).get(),
    base
      .collection(RECORD_COLLECTIONS.events)
      .orderBy("recordedAt", "desc")
      .limit(RECENT_EVENTS)
      .get(),
    base.collection(RECORD_COLLECTIONS.latest).limit(500).get(),
  ]);
  const parsedSources = sources.docs.map((d) =>
    recordSourceSchema.parse(d.data()),
  );
  const events = [...recent.docs, ...latest.docs].map((d) =>
    recordEventSchema.parse(d.data()),
  );
  const state = foldState({
    project,
    sources: parsedSources,
    events,
    openLoops: [],
    now,
  });
  return buildProof({
    project,
    publicStage: state.publicStage,
    sources: parsedSources,
    events,
    now,
  });
}

/** Why outsiders can't read it, in the owners' terms; null when they can. */
function hiddenBecause(project: RecordProject): string | null {
  if (project.visibility !== "public") {
    return project.visibility === "link"
      ? "Only people with the link see this project. Proof is served for public projects."
      : "This project is private. Make it public and agents can verify it.";
  }
  if (!publicProfilesOpen()) {
    return "Public pages aren't open yet, so nobody outside can read it.";
  }
  return null;
}

/** A public Project's proof, or nothing: private, link-only, missing, or public pages closed. */
export async function readPublicProof(
  db: Firestore,
  projectId: string,
  now: Date,
): Promise<SignedProof | null> {
  const project = await loadProject(db, projectId).catch(() => null);
  if (!project || hiddenBecause(project) !== null) {
    return null;
  }
  return (await built(db, project, now)).proof;
}

/** What the proof shows and leaves out, for the project's own people and agents. */
export async function readProofPreview(
  db: Firestore,
  grant: ActorGrant,
  projectId: string,
  now: Date,
): Promise<ProofPreview> {
  const project = await loadProject(db, projectId);
  authorize(grant, project, "read");
  const [proof, state] = await Promise.all([
    built(db, project, now),
    projectRef(db, projectId)
      .collection(RECORD_COLLECTIONS.state)
      .doc("current")
      .get(),
  ]);
  const why = hiddenBecause(project);
  return {
    shown: why === null,
    hiddenBecause: why,
    proof: proof.proof,
    recordStage:
      recordStageSchema.safeParse(state.get("state.stage")).data ??
      proof.proof.statement.stage,
    withheld: proof.withheld,
  };
}

/**
 * The public Project an address belongs to, when its owners made the project
 * public and count that address publicly. Anything else stays unknown.
 */
export async function findPublicProjectByAddress(
  db: Firestore,
  kind: SourceKind,
  ref: string,
): Promise<string | null> {
  let key: string;
  try {
    key = sourceKey(kind, ref);
  } catch {
    return null;
  }
  const claimed = await db
    .collection(RECORD_COLLECTIONS.sourceKeys)
    .doc(sha256(key))
    .get();
  if (!claimed.exists) {
    return null;
  }
  const projectId = String(claimed.get("projectId"));
  const project = await loadProject(db, projectId).catch(() => null);
  if (!project || hiddenBecause(project) !== null) {
    return null;
  }
  const source = await projectRef(db, projectId)
    .collection(RECORD_COLLECTIONS.sources)
    .doc(String(claimed.get("sourceId")))
    .get();
  const parsed = recordSourceSchema.safeParse(source.data());
  return parsed.success && parsed.data.countsPublicly ? projectId : null;
}
