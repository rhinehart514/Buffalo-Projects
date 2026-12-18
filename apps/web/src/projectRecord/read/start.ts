import "server-only";

// Starting a project, and attaching a source, the way an agent does it: the
// repository or site is read now, so a project started this morning shows its
// twelve weeks of charts this morning, not after the nightly read.

import {
  RECORD_LIMITS,
  recordProjectSchema,
  type RecordProject,
  type RecordSource,
  type SourceKind,
} from "@buffalo/schema";
import type { Firestore } from "firebase-admin/firestore";

import {
  RecordRuleBroken,
  sha256,
  sourceKey,
  unread,
  type ActorGrant,
} from "../core";
import {
  assertCanStart,
  attachOrRelease,
  createProject,
  findProjectBySource,
  loadProject,
  projectRef,
  RECORD_COLLECTIONS,
  systemGrant,
  updateProject,
} from "../store";

import { GitHubLimited, GitHubMissing, repoFullName } from "./github";
import { githubAppConfig, githubAppInstallLink } from "./githubApp";
import { checkProof, proofAsk, settleRepoProof, type ProofAsk } from "./proof";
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
 * doesn't show it publicly (renamed, misspelled, or private and not read as
 * our GitHub App yet: `install` says where that is granted). unconfirmed: an
 * outside service's page waits until it shows its code (`confirm`), and
 * nothing is read before then. null: a kind the record doesn't read itself.
 * A repository not shown to be theirs yet is read all the same: its history
 * says so and `confirm` carries what it still asks.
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
  /** What a source still waiting asks: its code, and where on its page it goes. */
  readonly confirm?: ProofAsk | null;
  /** The source as it stands now, when this read confirmed it or found it private. */
  readonly confirmed?: RecordSource;
  /**
   * Where a repository's owner installs our GitHub App so a private
   * repository is read; only on one GitHub doesn't show in public.
   */
  readonly install?: string | null;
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
  const taken = () =>
    new RecordRuleBroken(
      "taken",
      "Someone confirmed that address on their project first, so it was taken off this one",
    );
  if (source.proof && unread(source)) {
    // Just attached, its code is new; attached again, this is the check.
    const check =
      source.proof.askedAt === now.toISOString()
        ? null
        : await checkProof(db, grant, projectId, source, now, deps);
    if (check?.status === "taken") {
      throw taken();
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
      // Read as our GitHub App: private, so it counts for its own people only.
      const current = read.private
        ? { ...source, countsPublicly: false }
        : source;
      // Read either way; whether it holds its address is settled after.
      const settled = await settleRepoProof(
        db,
        grant,
        projectId,
        current,
        read.repo.description,
        now,
      );
      if (settled.status === "taken") {
        throw taken();
      }
      const history = read.limited ? "nightly" : "read";
      const { description } = read.repo;
      return settled.status === "confirmed"
        ? { history, description, confirm: null, confirmed: settled.source }
        : { history, description, confirm: settled.ask, confirmed: current };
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
    if (error instanceof RecordRuleBroken) {
      throw error;
    }
    // Not read now, so nothing was settled: a waiting one still asks.
    const confirm = proofAsk(source);
    if (error instanceof GitHubMissing) {
      const install = githubAppInstallLink(
        deps.githubApp === undefined ? githubAppConfig() : deps.githubApp,
      );
      return { history: "unreadable", confirm, install };
    }
    if (!(error instanceof GitHubLimited)) {
      // The source is attached either way; the nightly read tries again.
      console.error("[record-read] attached, not read yet", error);
    }
    return { history: "nightly", confirm };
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
  const { confirmed, ...read } = await readNow(
    db,
    grant,
    projectId,
    source,
    now,
    deps,
  );
  return { source: confirmed ?? source, ...read };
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

export interface Wanted {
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

/**
 * What a start would find, decided before anything is written. new: nothing
 * holds its sources, so a start makes it. yours: it is already one of this
 * person's projects (by its repo or site, or the same clientId). taken: a
 * source is on someone else's project, and whose stays private. invalid: the
 * repo or site can't be read as an address; note says why.
 */
export type StartPlan =
  | { readonly status: "new"; readonly wanted: readonly Wanted[] }
  | {
      readonly status: "yours";
      readonly wanted: readonly Wanted[];
      /** null when the project is outside this key's reach. */
      readonly project: Pick<RecordProject, "id" | "name" | "line"> | null;
    }
  | {
      readonly status: "taken";
      readonly wanted: readonly Wanted[];
      readonly note: string;
    }
  | { readonly status: "invalid"; readonly note: string };

/** The id createProject gives a clientId, scoped to its holder. */
function clientProjectId(principalId: string, clientId: string): string {
  return `p${sha256(`${principalId}\n${clientId}`).slice(0, 31)}`;
}

/**
 * The one rule for whether a start would make a project: shared by
 * startProject and the read-only plan an agent shows its person first.
 * Reads only; never writes.
 */
export async function planStart(
  db: Firestore,
  grant: ActorGrant,
  input: {
    clientId?: string | undefined;
    repo?: string | undefined;
    site?: string | undefined;
  },
  deps: ReadDeps = {},
): Promise<StartPlan> {
  let wanted: Wanted[];
  try {
    wanted = await wantedSources(input.repo, input.site, deps);
  } catch (error) {
    if (error instanceof RecordRuleBroken && error.code === "invalid") {
      return { status: "invalid", note: error.message };
    }
    throw error;
  }
  for (const source of wanted) {
    let found: Awaited<ReturnType<typeof findProjectBySource>>;
    try {
      found = await findProjectBySource(db, grant, source.kind, source.ref);
    } catch (error) {
      // On one of this person's projects, outside this key's reach.
      if (error instanceof RecordRuleBroken) {
        return { status: "yours", wanted, project: null };
      }
      throw error;
    }
    if (found) {
      const { id, name, line } = found.project;
      return { status: "yours", wanted, project: { id, name, line } };
    }
    const held = await db
      .collection(RECORD_COLLECTIONS.sourceKeys)
      .doc(sha256(sourceKey(source.kind, source.ref)))
      .get();
    if (held.exists) {
      return {
        status: "taken",
        wanted,
        note: `${source.label ?? source.ref} already belongs to another project`,
      };
    }
  }
  if (input.clientId) {
    const existing = await projectRef(
      db,
      clientProjectId(grant.principalId, input.clientId),
    ).get();
    const project = existing.exists
      ? recordProjectSchema.safeParse(existing.data()).data
      : undefined;
    if (project?.members[grant.principalId]) {
      const { id, name, line } = project;
      const reached =
        grant.projectIds === null || grant.projectIds.includes(id);
      return {
        status: "yours",
        wanted,
        project: reached ? { id, name, line } : null,
      };
    }
  }
  return { status: "new", wanted };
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
    /** Where our GitHub App is installed, on a repository not shown in public. */
    install: string | null;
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
  // A retry by clientId still attaches what it names, so only sources decide here.
  const plan = await planStart(
    db,
    grant,
    { repo: input.repo, site: input.site },
    deps,
  );
  if (plan.status === "invalid") {
    throw new RecordRuleBroken("invalid", plan.note);
  }
  const { wanted } = plan;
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
  if (plan.status === "yours") {
    if (!plan.project) {
      throw new RecordRuleBroken("not-found", "Project is unavailable");
    }
    return { project: plan.project, started: false, sources: [] };
  }
  if (plan.status === "taken") {
    throw new RecordRuleBroken("taken", plan.note);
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
      install: attached.install ?? null,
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
