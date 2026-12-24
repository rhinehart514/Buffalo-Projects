import "server-only";

// Whether the person who pasted an outside service's page runs it. Pasting a
// channel, package, store, events page or campaign proves nothing, so it waits
// on its project, holding no address, until the code its project was given
// shows in words only its owner writes there (`proofText`). The first project
// to show it keeps the address; any other copy is taken off and says so. Only
// then is it read, and only then may its service's name and description name
// the project.
//
// A GitHub repository is the same question with one difference (12/18): it is
// read while it waits, so its own people see its work the day they add it.
// It is theirs when they signed in with the account it sits under (decided at
// attach, in store.ts) or when its description, which only its owners write,
// shows the code (`settleRepoProof`).

import { RECORD_LIMITS, type RecordSource } from "@buffalo/schema";
import type { Firestore } from "firebase-admin/firestore";

import type { ActorGrant } from "../core";
import { confirmSource, releaseIfTaken } from "../sourceClaimStore";
import { githubOwnerOf } from "../sourceProofStore";
import { loadProject, systemGrant, updateProject } from "../store";

import {
  PROOF_PLACE,
  proofText,
  ReadRefused,
  recognizePublic,
  showsCode,
  type PublicReader,
} from "./public";
import { publicReaderOf, readPublicInto, type ReadDeps } from "./write";

/** What a source not yet confirmed asks its owner to do, in their service's words. */
export interface ProofAsk {
  readonly code: string;
  /** "YouTube", "npm". */
  readonly service: string;
  /** Where the code goes: "the channel's description". */
  readonly place: string;
}

export type ProofCheck =
  | {
      readonly status: "confirmed";
      readonly source: RecordSource;
      /** Whether its service answered the first read. */
      readonly read: boolean;
      readonly description: string | null;
    }
  | {
      readonly status: "waiting";
      readonly source: RecordSource;
      readonly ask: ProofAsk;
      /** Why the page couldn't be looked at, when it couldn't. */
      readonly problem: string | null;
    }
  | { readonly status: "taken"; readonly source: RecordSource };

/** The ask a waiting source shows; null once confirmed or for an address no reader knows. */
export function proofAsk(
  source: Pick<RecordSource, "proof" | "url" | "kind" | "key">,
): ProofAsk | null {
  if (!source.proof) {
    return null;
  }
  if (source.kind === "repo") {
    return githubOwnerOf(source.key)
      ? {
          code: source.proof.code,
          service: "GitHub",
          place: "the repository's description",
        }
      : null;
  }
  if (!source.url) {
    return null;
  }
  let known;
  try {
    known = recognizePublic(new URL(source.url));
  } catch {
    known = null;
  }
  const reader: PublicReader | null = known?.reader ?? null;
  return {
    code: source.proof.code,
    service: known?.service ?? new URL(source.url).hostname,
    place: reader ? PROOF_PLACE[reader] : "its description",
  };
}

/**
 * Look at a waiting source's own page for its code. Shown: it holds its
 * address, is read now, and a project still named by the pasted address takes
 * the service's own name and description. Not shown: it keeps waiting. Another
 * project confirmed it first: this copy is taken off.
 */
export async function checkProof(
  db: Firestore,
  grant: ActorGrant,
  projectId: string,
  source: RecordSource,
  now: Date,
  deps: ReadDeps = {},
): Promise<ProofCheck> {
  const ask = proofAsk(source);
  if (!ask || !source.proof || !source.url) {
    return { status: "confirmed", source, read: false, description: null };
  }
  if (await releaseIfTaken(db, grant, projectId, source.id, now)) {
    return { status: "taken", source };
  }
  const reader = await publicReaderOf(
    { kind: source.kind, url: source.url },
    deps,
  );
  if (!reader) {
    return {
      status: "waiting",
      source,
      ask,
      problem: "Nothing here reads that address yet.",
    };
  }
  let text: string;
  try {
    text = await proofText(
      reader,
      { url: source.url },
      { fetcher: deps.publicFetcher, robots: deps.robots, now },
    );
  } catch (error) {
    if (error instanceof ReadRefused) {
      return { status: "waiting", source, ask, problem: `${error.line.text}.` };
    }
    throw error;
  }
  if (!showsCode(text, source.proof.code)) {
    return { status: "waiting", source, ask, problem: null };
  }
  const confirmed = await confirmSource(db, grant, projectId, source.id, now);
  if (confirmed.outcome === "taken") {
    return { status: "taken", source };
  }
  const read = await readPublicInto(
    db,
    grant.principalId,
    projectId,
    confirmed.source,
    now,
    deps,
  );
  // The service's own name for it ("Buffalo WordPress Users"), written by the
  // reader, and only for a project still named by the address pasted.
  const name = read.name?.trim();
  const project = await loadProject(db, projectId);
  if (name && project.name === source.label && name !== project.name) {
    await updateProject(
      db,
      systemGrant("record-read", grant.principalId),
      projectId,
      {
        expectedRevision: project.revision,
        name: name.slice(0, RECORD_LIMITS.nameLength),
        line:
          project.line ||
          (read.description ?? "").slice(0, RECORD_LIMITS.lineLength),
      },
      now,
    );
  }
  return {
    status: "confirmed",
    source: confirmed.source,
    read: read.read,
    description: read.description,
  };
}

/**
 * A repository just read, waiting to be shown as theirs: its description
 * shows the code, so it holds its address from now on; or it keeps waiting,
 * still read. Another project confirmed it first: this copy is taken off.
 */
export async function settleRepoProof(
  db: Firestore,
  grant: ActorGrant,
  projectId: string,
  source: RecordSource,
  description: string | null,
  now: Date,
): Promise<
  | { readonly status: "confirmed"; readonly source: RecordSource }
  | { readonly status: "waiting"; readonly ask: ProofAsk | null }
  | { readonly status: "taken" }
> {
  if (!source.proof) {
    return { status: "confirmed", source };
  }
  if (!showsCode(description ?? "", source.proof.code)) {
    return (await releaseIfTaken(db, grant, projectId, source.id, now))
      ? { status: "taken" }
      : { status: "waiting", ask: proofAsk(source) };
  }
  const confirmed = await confirmSource(db, grant, projectId, source.id, now);
  return confirmed.outcome === "taken"
    ? { status: "taken" }
    : { status: "confirmed", source: confirmed.source };
}

/** What a repository still waiting asks of its owner, in one line. */
export function repoAskLine(ask: ProofAsk): string {
  return `Not confirmed yet: it is read for you now. To show it is yours, sign in with the GitHub account it sits under, or add ${ask.code} to ${ask.place} on ${ask.service}, then check again.`;
}

/** What a check said, as one plain line for the person who asked. */
export function proofLine(check: ProofCheck): string {
  if (check.status === "confirmed") {
    return `${check.source.label} is confirmed and read.`;
  }
  if (check.status === "taken") {
    return `Someone confirmed ${check.source.label} on their own project first, so it was taken off this one.`;
  }
  return check.problem ?? askLine(check.ask);
}

/** What a waiting source still asks of its owner, in one line. */
export function askLine(ask: ProofAsk): string {
  return `Not confirmed yet: add ${ask.code} to ${ask.place} on ${ask.service}, then check again.`;
}
