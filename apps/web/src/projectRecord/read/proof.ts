import "server-only";

// Whether the person who pasted an outside service's page runs it. Pasting a
// channel, package, store, events page or campaign proves nothing, so it waits
// on its project, holding no address, until the code its project was given
// shows in words only its owner writes there (`proofText`). The first project
// to show it keeps the address; any other copy is taken off and says so. Only
// then is it read, and only then may its service's name and description name
// the project.

import { RECORD_LIMITS, type RecordSource } from "@buffalo/schema";
import type { Firestore } from "firebase-admin/firestore";

import type { ActorGrant } from "../core";
import {
  confirmSource,
  loadProject,
  releaseIfTaken,
  systemGrant,
  updateProject,
} from "../store";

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
  source: Pick<RecordSource, "proof" | "url">,
): ProofAsk | null {
  if (!source.proof || !source.url) {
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
