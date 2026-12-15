import "server-only";

// Starting a project, and attaching a source, the way an agent does it: the
// repository or site is read now, so a project started this morning shows its
// twelve weeks of charts this morning, not after the nightly read.

import {
  RECORD_LIMITS,
  type RecordProject,
  type RecordSource,
  type SourceKind,
} from "@buffalo/schema";
import type { Firestore } from "firebase-admin/firestore";

import { RecordRuleBroken, sha256, sourceKey, type ActorGrant } from "../core";
import {
  assertCanStart,
  attachOrRelease,
  createProject,
  findProjectBySource,
  loadProject,
  RECORD_COLLECTIONS,
  systemGrant,
  updateProject,
} from "../store";

import { GitHubLimited, GitHubMissing, repoFullName } from "./github";
import { checkProof, proofAsk, type ProofAsk } from "./proof";
import { classifyAddress, PUBLIC_KINDS, refusedAtPaste } from "./public";
import {
  readPublicInto,
  readRepoInto,
  readSiteInto,
  type ReadDeps,
} from "./write";

import { checkableAddress } from "@/projectRecord/check/addressCheck";

const GITHUB_KEY = "repo:github.com/";

/**
 * What came of reading a source just attached. read: its history is in.
 * nightly: GitHub said wait, so the nightly read fills it. unreadable: GitHub
 * doesn't show it publicly (private, renamed or misspelled). unconfirmed: an
 * outside service's page waits until it shows its code (`confirm`), and
 * nothing is read before then. null: a kind the record doesn't read itself.
 */
export type HistoryRead =
  | "read"
  | "nightly"
  | "unreadable"
  | "unconfirmed"
  | null;

interface ReadNow {
  readonly history: HistoryRead;
  /** What the repository says it is, on GitHub. */
  readonly description?: string | null;
  /** What an unconfirmed source asks: its code, and where on its page it goes. */
  readonly confirm?: ProofAsk | null;
}

async function readNow(
  db: Firestore,
  grant: ActorGrant,
  projectId: string,
  source: RecordSource,
  now: Date,
  deps: ReadDeps,
): Promise<ReadNow> {
  const uid = grant.principalId;
  if (source.proof) {
    // Just attached, its code is new; attached again, this is the check.
    const check =
      source.proof.askedAt === now.toISOString()
        ? null
        : await checkProof(db, grant, projectId, source, now, deps);
    if (check?.status === "taken") {
      throw new RecordRuleBroken(
        "taken",
        "Someone confirmed that address on their project first, so it was taken off this one",
      );
    }
    if (check?.status === "confirmed") {
      return {
        history: check.read ? "read" : null,
        description: check.description,
        confirm: null,
      };
    }
    return { history: "unconfirmed", confirm: proofAsk(source) };
  }
  try {
    if (source.kind === "repo" && source.key.startsWith(GITHUB_KEY)) {
      const read = await readRepoInto(
        db,
        uid,
        projectId,
        source,
        source.key.slice(GITHUB_KEY.length),
        now,
        deps,
      );
      return {
        history: read.limited ? "nightly" : "read",
        description: read.repo.description,
      };
    }
    if (source.kind === "site") {
      const read = await readSiteInto(db, uid, projectId, source, now, deps);
      return { history: read.read ? "read" : "unreadable" };
    }
    if (PUBLIC_KINDS.includes(source.kind)) {
      const read = await readPublicInto(db, uid, projectId, source, now, deps);
      return {
        history: read.read ? "read" : null,
        description: read.description,
      };
    }
    return { history: null };
  } catch (error) {
    if (error instanceof GitHubMissing) {
      return { history: "unreadable" };
    }
    if (!(error instanceof GitHubLimited)) {
      // The source is attached either way; the nightly read tries again.
      console.error("[record-read] attached, not read yet", error);
    }
    return { history: "nightly" };
  }
}

/** Attach a source and read it now. One already on this project is a no-op. */
export async function attachAndRead(
  db: Firestore,
  grant: ActorGrant,
  projectId: string,
  input: {
    kind: SourceKind;
    ref: string;
    label?: string;
    countsPublicly: boolean;
  },
  now: Date,
  deps: ReadDeps = {},
): Promise<{ source: RecordSource; history: HistoryRead } & ReadNow> {
  const recognized = await asRecognized(input, deps);
  const source = await attachOrRelease(db, grant, projectId, recognized, now);
  const read = await readNow(db, grant, projectId, source, now, deps);
  return { source, ...read };
}

/**
 * A "site" that is really a channel, package, store, events page or campaign
 * is attached as that, so it is read for what it is.
 */
async function asRecognized<
  T extends { kind: SourceKind; ref: string; label?: string },
>(input: T, deps: ReadDeps): Promise<T> {
  if (input.kind !== "site") {
    return input;
  }
  const url = checkableAddress(input.ref);
  const known = url
    ? await classifyAddress(url, {
        fetcher: deps.publicFetcher,
        robots: deps.robots,
      })
    : null;
  const refused = refusedAtPaste(known);
  if (refused) {
    throw new RecordRuleBroken("invalid", refused);
  }
  return known
    ? {
        ...input,
        kind: known.kind,
        ref: known.ref,
        label: input.label ?? known.label,
      }
    : input;
}

interface Wanted {
  readonly kind: SourceKind;
  readonly ref: string;
  readonly label?: string;
}

/** The sources a start names, checked before anything is made. */
async function wantedSources(
  repo: string | undefined,
  site: string | undefined,
  deps: ReadDeps,
): Promise<Wanted[]> {
  const wanted: Wanted[] = [];
  if (repo) {
    const fullName = repoFullName(repo);
    if (fullName) {
      wanted.push({
        kind: "repo",
        ref: `https://github.com/${fullName}`,
        label: fullName,
      });
    } else {
      // Throws "invalid" for anything that isn't a repository address.
      sourceKey("repo", repo);
      wanted.push({ kind: "repo", ref: repo });
    }
  }
  if (site) {
    const url = checkableAddress(site);
    if (!url) {
      throw new RecordRuleBroken(
        "invalid",
        "site: use a public http(s) address",
      );
    }
    const fullName = repoFullName(url.href);
    // A channel, package, store, events page or campaign is read as what it is.
    const known = fullName
      ? null
      : await classifyAddress(url, {
          fetcher: deps.publicFetcher,
          robots: deps.robots,
        });
    const refused = refusedAtPaste(known);
    if (refused) {
      throw new RecordRuleBroken("invalid", `site: ${refused}`);
    }
    wanted.push(
      fullName
        ? {
            kind: "repo",
            ref: `https://github.com/${fullName}`,
            label: fullName,
          }
        : known
          ? { kind: known.kind, ref: known.ref, label: known.label }
          : { kind: "site", ref: url.href },
    );
  }
  return wanted;
}

export interface Started {
  readonly project: Pick<RecordProject, "id" | "name" | "line">;
  /** false when this person already had it: same clientId, or the repo is on their project. */
  readonly started: boolean;
  readonly sources: readonly {
    kind: SourceKind;
    label: string;
    history: HistoryRead;
    confirm: ProofAsk | null;
  }[];
}

/**
 * Start a private project owned by the caller's own person, with a repo and a
 * site attached and read now. A source already on one of this person's
 * projects returns that project; one on anyone else's is refused before
 * anything is made, without saying whose. Idempotent by clientId.
 */
export async function startProject(
  db: Firestore,
  grant: ActorGrant,
  input: {
    clientId?: string | undefined;
    name: string;
    line: string;
    status: RecordProject["status"];
    repo?: string | undefined;
    site?: string | undefined;
  },
  now: Date,
  deps: ReadDeps = {},
): Promise<Started> {
  assertCanStart(grant, input.status);
  const wanted = await wantedSources(input.repo, input.site, deps);
  if (
    wanted.length > 0 &&
    grant.scopes !== "person" &&
    !grant.scopes.includes("sources")
  ) {
    throw new RecordRuleBroken(
      "forbidden",
      "This key cannot attach sources; start the project without repo or site",
    );
  }
  for (const source of wanted) {
    const found = await findProjectBySource(db, grant, source.kind, source.ref);
    if (found) {
      const { id, name, line } = found.project;
      return { project: { id, name, line }, started: false, sources: [] };
    }
    const held = await db
      .collection(RECORD_COLLECTIONS.sourceKeys)
      .doc(sha256(sourceKey(source.kind, source.ref)))
      .get();
    if (held.exists) {
      throw new RecordRuleBroken(
        "taken",
        `${source.label ?? source.ref} already belongs to another project`,
      );
    }
  }
  const project = await createProject(
    db,
    grant,
    {
      name: input.name,
      line: input.line,
      status: input.status,
      clientId: input.clientId,
    },
    now,
  );
  const sources: Started["sources"][number][] = [];
  let described: string | null = null;
  for (const source of wanted) {
    const attached = await attachAndRead(
      db,
      grant,
      project.id,
      // Read by the record itself, as the site's own add does.
      { ...source, countsPublicly: true },
      now,
      deps,
    );
    sources.push({
      kind: attached.source.kind,
      label: attached.source.label,
      history: attached.history,
      confirm: attached.confirm ?? null,
    });
    described ??= attached.description?.trim() || null;
  }
  const started = project.createdAt === now.toISOString();
  let { line } = project;
  // No line given: the repository's own description, as the site's add does.
  // Written by the reader, so the project never shows it as the person's.
  if (started && !line && described) {
    line = described.slice(0, RECORD_LIMITS.lineLength);
    const current = await loadProject(db, project.id);
    await updateProject(
      db,
      systemGrant("record-read", grant.principalId),
      project.id,
      { expectedRevision: current.revision, line },
      now,
    );
  }
  return {
    project: { id: project.id, name: project.name, line },
    started,
    sources,
  };
}
