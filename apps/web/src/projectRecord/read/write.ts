import "server-only";

// Turns one read of a public source into the record: events the source itself
// stands behind (commits, a release, deploys, a site check, changed numbers)
// and the words it showed (language, license, a price), every one with the
// address it came from. Writing the same read twice adds nothing.

import type { EventInput, RecordSource } from "@buffalo/schema";
import type { Firestore } from "firebase-admin/firestore";
import { z } from "zod";

import { type FactLine } from "../contracts";
import { RecordRuleBroken, type PublicReader } from "../core";
import { pageCheckName, SITE_CHECK } from "../doneWhen";
import { pagesWaitingOn, workWaitingOn } from "../handoffStore";
import type { OpenWork } from "../openWork";
import {
  addCommitAgents,
  keepSourcePrivate,
  readProjectFacts,
  readRecordedByClientId,
  writeSourceFacts,
  type SourceFacts,
} from "../sourceReadStore";
import { loadProject, recordEvents, sourceAdapterGrant } from "../store";

import {
  GitHubMissing,
  HISTORY_DAYS,
  readGitHubRepo,
  readPagePicture,
  type GitHubReadDeps,
  type GitHubRepo,
  type GitHubRepoDetail,
} from "./github";
import {
  githubAppConfig,
  privateRepoAccess,
  type GitHubAppConfig,
  type PrivateRepoAccess,
} from "./githubApp";
import {
  readGitHubWork,
  type FinishedWork,
  type WorkAccess,
} from "./githubWork";
import {
  hostedOn,
  isShopifyStore,
  readPublicSource,
  recognizePublic,
  type Fetcher,
} from "./public";

import type { BuilderPatch } from "@/builders/service";
import { counted } from "@/lib/counted";
import type { RobotsGuard } from "@/lib/http/robots";
import {
  checkAddress,
  type AddressCheckDeps,
} from "@/projectRecord/check/addressCheck";
import { DAY_MS } from "@/time/duration";

/** What reading needs from the outside world; tests pass their own. */
export interface ReadDeps extends GitHubReadDeps {
  readonly site?: AddressCheckDeps;
  /** Fills a Builder's empty fields; the Builder service's own by default. */
  readonly patchBuilder?: (uid: string, patch: BuilderPatch) => Promise<void>;
  /** Read a repository's whole twelve weeks again, not only since its last read. */
  readonly fullHistory?: boolean;
  /** Reads YouTube, feeds, stores, registries and event hosts; tests pass their own. */
  readonly publicFetcher?: Fetcher;
  /** Asked before every one of those reads; robots.txt through the same fetcher by default. */
  readonly robots?: RobotsGuard;
  /** The GitHub App private repositories are read as; `githubAppConfig()` by default, null for none. */
  readonly githubApp?: GitHubAppConfig | null;
}

/** A nightly read always covers the last 30 days, so its counts stay whole. */
const NIGHTLY_DAYS = 30;
/** And a week before its last read, so commits pushed late are still caught. */
const OVERLAP_DAYS = 7;

const EVENTS_PER_WRITE = 50;

function clip(value: string, max = 280): string {
  const trimmed = value.replace(/\s+/gu, " ").trim();
  return trimmed.length > max ? `${trimmed.slice(0, max - 1)}…` : trimmed;
}

function day(now: Date): string {
  return now.toISOString().slice(0, 10);
}

/**
 * Where a repository read starts. A first read, or a full one, goes back the
 * whole twelve weeks; after that a night reads the last 30 days, or from a
 * week before its last whole read when that was longer ago.
 */
export function historySince(
  now: Date,
  lastReadAt: string | null,
  full = false,
): Date {
  const furthest = now.getTime() - HISTORY_DAYS * DAY_MS;
  const last = lastReadAt ? Date.parse(lastReadAt) : Number.NaN;
  if (full || !Number.isFinite(last)) {
    return new Date(furthest);
  }
  return new Date(
    Math.max(
      furthest,
      Math.min(
        now.getTime() - NIGHTLY_DAYS * DAY_MS,
        last - OVERLAP_DAYS * DAY_MS,
      ),
    ),
  );
}

/**
 * Append events, counting only the new ones. A chunk that conflicts (a
 * release renamed since, say) is retried one event at a time, so one changed
 * line never keeps the rest out; the ones that still conflict are returned.
 */
export async function writeEvents(
  db: Firestore,
  grant: ReturnType<typeof sourceAdapterGrant>,
  projectId: string,
  inputs: readonly EventInput[],
  now: Date,
): Promise<{ recorded: number; conflicts: EventInput[] }> {
  const conflicts: EventInput[] = [];
  let recorded = 0;
  for (let i = 0; i < inputs.length; i += EVENTS_PER_WRITE) {
    const chunk = inputs.slice(i, i + EVENTS_PER_WRITE);
    try {
      const results = await recordEvents(db, grant, projectId, chunk, now);
      recorded += results.filter((r) => r.outcome === "recorded").length;
    } catch (error) {
      if (!(error instanceof RecordRuleBroken) || error.code !== "conflict") {
        throw error;
      }
      for (const input of chunk) {
        try {
          const results = await recordEvents(
            db,
            grant,
            projectId,
            [input],
            now,
          );
          recorded += results.filter((r) => r.outcome === "recorded").length;
        } catch (inner) {
          if (
            !(inner instanceof RecordRuleBroken) ||
            inner.code !== "conflict"
          ) {
            throw inner;
          }
          conflicts.push(input);
        }
      }
    }
  }
  return { recorded, conflicts };
}

/** Numbers recorded as measures, written only when they changed since the last read. */
function changedMeasures(
  sourceId: string,
  url: string,
  previous: Readonly<Record<string, number>>,
  current: readonly {
    key: string;
    name: string;
    value: number | null;
    title: string;
  }[],
  now: Date,
): { inputs: EventInput[]; values: Record<string, number> } {
  const values = new Map(Object.entries(previous));
  const inputs: EventInput[] = [];
  for (const measure of current) {
    if (measure.value === null) {
      continue;
    }
    values.set(measure.key, measure.value);
    if (previous[measure.key] === measure.value) {
      continue;
    }
    inputs.push({
      clientId: `measure:${measure.key}:${measure.value}:${day(now)}`,
      kind: "measure",
      title: clip(measure.title),
      sourceId,
      url,
      data: { name: measure.name, value: measure.value, unit: "" },
    });
  }
  return { inputs, values: Object.fromEntries(values) };
}

/** The words a repository shows about itself, each with its address. */
export function repoFactLines(repo: GitHubRepoDetail): FactLine[] {
  const lines: FactLine[] = [];
  if (repo.description) {
    lines.push({
      name: "description",
      text: clip(repo.description, 400),
      source: repo.url,
    });
  }
  if (repo.homepage) {
    lines.push({
      name: "homepage",
      text: `Homepage ${repo.homepage}`,
      source: repo.url,
    });
  }
  if (repo.language) {
    lines.push({
      name: "language",
      text: `Written mostly in ${repo.language}`,
      source: repo.url,
    });
  }
  if (repo.license) {
    lines.push({
      name: "license",
      text: `Licensed ${repo.license}`,
      source: repo.url,
    });
  }
  if (repo.topics.length) {
    lines.push({
      name: "topics",
      text: clip(`Topics: ${repo.topics.join(", ")}`, 400),
      source: repo.url,
    });
  }
  if (repo.pushedAt) {
    lines.push({
      name: "pushed",
      text: `Last pushed ${repo.pushedAt.slice(0, 10)}`,
      source: repo.url,
    });
  }
  if (repo.commits !== null) {
    const monthAgo = Date.parse(repo.readAt) - NIGHTLY_DAYS * DAY_MS;
    const recent = repo.commits.filter((c) => Date.parse(c.at) >= monthAgo);
    // Capped inside the month: there were at least this many, maybe more.
    const short = repo.commitsCapped && recent.length === repo.commits.length;
    lines.push({
      name: "commits30d",
      text: short
        ? `${recent.length} or more commits in the last 30 days`
        : `${counted(recent.length, "commit", "commits")} in the last 30 days`,
      source: `${repo.url}/commits`,
    });
    if (repo.commitsCapped) {
      const oldest = repo.commits.at(-1)?.at.slice(0, 10);
      lines.push({
        name: "commitsCapped",
        text: `Read the latest ${repo.commits.length} commits${oldest ? `, back to ${oldest}` : ""}; older ones were not read`,
        source: `${repo.url}/commits`,
      });
    }
  }
  for (const pkg of repo.packages) {
    lines.push({
      name: pkg.registry,
      text: `Published on ${pkg.registry === "npm" ? "npm" : "PyPI"} as ${pkg.name}, version ${pkg.version}${pkg.at ? ` on ${pkg.at.slice(0, 10)}` : ""}`,
      source: pkg.url,
    });
  }
  return lines;
}

/** The commits, releases and production deploys a repository read shows, as events. */
export function repoEvents(
  sourceId: string,
  repo: GitHubRepoDetail,
): EventInput[] {
  const events: EventInput[] = [];
  for (const commit of repo.commits ?? []) {
    events.push({
      clientId: `commit:${commit.sha}`,
      kind: "commit",
      title: clip(commit.message),
      at: commit.at,
      sourceId,
      url: commit.url,
      // Only when an agent helped: a commit without one hashes as it always did.
      data: commit.agents.length ? { agents: [...commit.agents] } : undefined,
    });
  }
  const releases = new Map(repo.releases.map((r) => [r.tag, r]));
  if (repo.release && !releases.has(repo.release.tag)) {
    releases.set(repo.release.tag, repo.release);
  }
  for (const { tag, name, at, url } of releases.values()) {
    events.push({
      clientId: `release:${tag}`,
      kind: "release",
      title: clip(
        name && name !== tag ? `Released ${tag}: ${name}` : `Released ${tag}`,
      ),
      at,
      sourceId,
      url,
    });
  }
  for (const deployment of repo.deployments) {
    events.push({
      clientId: `deploy:${deployment.id}`,
      kind: "deploy",
      title: clip(`Deployed to ${deployment.environment}`),
      at: deployment.at,
      sourceId,
      url: deployment.url,
    });
  }
  return events;
}

async function sourceFactsOf(
  db: Firestore,
  projectId: string,
  sourceId: string,
): Promise<SourceFacts | null> {
  return (
    (await readProjectFacts(db, projectId)).find(
      (facts) => facts.sourceId === sourceId,
    ) ?? null
  );
}

/** What one repository write did: new events, and earlier commits that gained their agents. */
export interface RepoWrite {
  readonly events: number;
  readonly agentsAdded: number;
}

/** Everything a repository read becomes, written by the repository itself. */
export async function writeRepoRead(
  db: Firestore,
  uid: string,
  projectId: string,
  source: RecordSource,
  repo: GitHubRepoDetail,
  now: Date,
  known?: SourceFacts | null,
  work?: OpenWork,
): Promise<RepoWrite> {
  const grant = sourceAdapterGrant(uid, projectId, source.id, "github");
  const prior =
    known === undefined ? await sourceFactsOf(db, projectId, source.id) : known;
  const previous = prior?.values ?? {};
  const events = repoEvents(source.id, repo);
  const measures = changedMeasures(
    source.id,
    repo.url,
    previous,
    [
      {
        key: "stars",
        name: "GitHub stars",
        value: repo.stars,
        title: `${counted(repo.stars, "star", "stars")} on GitHub`,
      },
      {
        key: "openIssues",
        name: "Open issues",
        value: repo.openIssues,
        title: `${counted(repo.openIssues, "open issue", "open issues")} on GitHub`,
      },
      {
        key: "contributors",
        name: "Contributors",
        value: repo.contributors,
        title:
          repo.contributors === null
            ? ""
            : `${counted(repo.contributors, "contributor", "contributors")} on GitHub`,
      },
    ],
    now,
  );
  const { recorded, conflicts } = await writeEvents(
    db,
    grant,
    projectId,
    [...events, ...measures.inputs],
    now,
  );
  // A commit read before agents were kept conflicts on its new data: add it.
  const agentsAdded = await addCommitAgents(db, grant, projectId, conflicts);
  const facts: SourceFacts = {
    sourceId: source.id,
    kind: "repo",
    // A read GitHub stopped partway keeps the last whole read's time, so the
    // next night starts from there and nothing in between is skipped.
    readAt: repo.limited && prior ? prior.readAt : repo.readAt,
    lines: repoFactLines(repo),
    picture: repo.picture,
    values: measures.values,
    // A read that didn't ask what is open leaves what the last one showed.
    work: work ?? prior?.work,
  };
  await writeSourceFacts(db, grant, projectId, facts);
  return { events: recorded, agentsAdded };
}

/** What closed the handoffs waiting on it, in the repository's own words. */
function workEvents(
  sourceId: string,
  done: readonly FinishedWork[],
): EventInput[] {
  return done.map((one) => ({
    clientId: `${one.kind}:${one.number}:${one.at}`,
    kind: one.kind,
    title: clip(
      `${one.kind === "merge" ? "Merged pull request" : "Closed issue"} #${one.number}${one.notPlanned ? " as not planned" : ""}: ${one.title}`,
    ),
    at: one.at,
    sourceId,
    url: one.url,
    data: { number: one.number },
  }));
}

/**
 * What is open on a repository, and what handoffs wait on there: one that
 * finished is written as the repository's own evidence, which closes them.
 */
async function readWorkInto(
  db: Firestore,
  grant: ReturnType<typeof sourceAdapterGrant>,
  projectId: string,
  sourceId: string,
  repo: string,
  access: WorkAccess,
  prior: OpenWork | null,
  now: Date,
  deps: ReadDeps,
): Promise<{ work: OpenWork; events: number }> {
  const { work, done } = await readGitHubWork(repo, {
    deps: { ...deps, now },
    access,
    waited: await workWaitingOn(db, projectId, sourceId),
    prior,
  });
  const { recorded } = await writeEvents(
    db,
    grant,
    projectId,
    workEvents(sourceId, done),
    now,
  );
  return { work, events: recorded };
}

/**
 * A token for a repository GitHub shows nothing of in public, or null. Only
 * for the person who attached it, while they are still on the project and
 * GitHub says the account they signed in with can read it: someone else on
 * the project having access is not their yes.
 */
async function privateTokenFor(
  db: Firestore,
  projectId: string,
  source: RecordSource,
  fullName: string,
  deps: ReadDeps,
): Promise<PrivateRepoAccess | null> {
  const config =
    deps.githubApp === undefined ? githubAppConfig() : deps.githubApp;
  const by = source.attachedBy;
  const uid =
    by.kind === "person" ? by.id : by.kind === "agent" ? by.holderId : null;
  if (!config || !uid) {
    return null;
  }
  const project = await loadProject(db, projectId);
  if (!Object.hasOwn(project.members, uid)) {
    return null;
  }
  const user = await db.collection("users").doc(uid).get();
  const binding = z
    .object({
      githubId: z.number().int().positive(),
      githubLogin: z.string().min(1),
    })
    .safeParse(user.data());
  if (!binding.success) {
    return null;
  }
  const { githubId: id, githubLogin: login } = binding.data;
  return privateRepoAccess(
    fullName,
    { id, login },
    {
      config,
      fetcher: deps.fetcher,
    },
  );
}

/**
 * Read a repository now and write what it showed. One GitHub shows nothing
 * of in public is read as our GitHub App when the person who attached it may
 * (`private`), and from then on it counts for the project's own people only.
 */
export async function readRepoInto(
  db: Firestore,
  uid: string,
  projectId: string,
  source: RecordSource,
  fullName: string,
  now: Date,
  deps: ReadDeps = {},
  listed?: GitHubRepo,
): Promise<
  RepoWrite & {
    limited: boolean;
    capped: boolean;
    repo: GitHubRepoDetail;
    private: boolean;
  }
> {
  const known = await sourceFactsOf(db, projectId, source.id);
  const since = historySince(now, known?.readAt ?? null, deps.fullHistory);
  let repo: GitHubRepoDetail;
  let access: PrivateRepoAccess | null = null;
  try {
    repo = await readGitHubRepo(fullName, { ...deps, now, listed, since });
  } catch (error) {
    access =
      error instanceof GitHubMissing
        ? await privateTokenFor(db, projectId, source, fullName, deps)
        : null;
    if (!access) {
      if (error instanceof GitHubMissing && known?.work) {
        // Private or gone, and not ours to read any more: neither are the
        // titles and logins it showed.
        await writeSourceFacts(
          db,
          sourceAdapterGrant(uid, projectId, source.id, "github"),
          projectId,
          { ...known, work: undefined },
        );
      }
      throw error;
    }
    const read = await readGitHubRepo(fullName, {
      ...deps,
      token: access.token,
      private: true,
      now,
      since,
    });
    // A picture inside a private repository opens for nobody: don't keep it.
    const hidden = read.picture?.url.startsWith(
      "https://raw.githubusercontent.com/",
    );
    repo = hidden ? { ...read, picture: null } : read;
    if (source.countsPublicly) {
      await keepSourcePrivate(db, projectId, source.id);
    }
  }
  // Once GitHub said stop, nothing more is asked tonight.
  const open = repo.limited
    ? null
    : await readWorkInto(
        db,
        sourceAdapterGrant(uid, projectId, source.id, "github"),
        projectId,
        source.id,
        repo.fullName,
        access ?? { issues: true, pulls: true },
        known?.work ?? null,
        now,
        access ? { ...deps, token: access.token } : deps,
      );
  const wrote = await writeRepoRead(
    db,
    uid,
    projectId,
    source,
    repo,
    now,
    known,
    open?.work,
  );
  return {
    ...wrote,
    events: wrote.events + (open?.events ?? 0),
    limited: repo.limited,
    capped: repo.commitsCapped,
    repo,
    private: access !== null,
  };
}

/**
 * Read a site now (the same check `/check` runs) and write it: one check the
 * site stands behind, and every line it showed as a fact, prices and checkout
 * links included. Those never raise Stage.
 */
export async function readSiteInto(
  db: Firestore,
  uid: string,
  projectId: string,
  source: RecordSource,
  now: Date,
  deps: ReadDeps = {},
): Promise<{ events: number; read: boolean; name: string | null }> {
  if (!source.url) {
    return { events: 0, read: false, name: null };
  }
  const result = await checkAddress(source.url, {
    ...deps.site,
    now: () => now,
  });
  if (result.status !== "checked") {
    return { events: 0, read: false, name: null };
  }
  const { check } = result;
  const grant = sourceAdapterGrant(uid, projectId, source.id, "site");
  const status = check.site?.status ?? null;
  const answered = status !== null && status < 400;
  const { recorded: events } = await writeEvents(
    db,
    grant,
    projectId,
    [
      {
        // One check a day per result: a night that reads the same adds nothing.
        clientId: `site:${answered ? "pass" : "fail"}:${day(now)}`,
        kind: "check",
        title: clip(
          status === null
            ? `${SITE_CHECK}: no answer`
            : `${SITE_CHECK}: ${status}${check.site?.ms !== null && check.site?.ms !== undefined ? ` in ${check.site.ms} ms` : ""}`,
        ),
        sourceId: source.id,
        url: check.site?.finalUrl ?? source.url,
        data: {
          name: SITE_CHECK,
          result: answered ? "pass" : "fail",
          simulated: false,
        },
      },
    ],
    now,
  );
  const pages = await checkWaitingPages(
    db,
    grant,
    projectId,
    source.id,
    now,
    deps,
  );
  await writeSourceFacts(db, grant, projectId, {
    sourceId: source.id,
    kind: "site",
    readAt: check.checkedAt,
    lines: [
      ...hostedLine(source.url),
      ...check.lines.slice(0, 39).map((line) => ({
        name: "site",
        text: clip(line.text, 400),
        source: line.source.slice(0, 2048),
      })),
    ],
    picture: await readPagePicture(
      check.site?.finalUrl ?? source.url,
      deps.fetcher,
    ),
    values: {},
  });
  return { events: events + pages, read: true, name: check.name };
}

/**
 * The pages open handoffs wait on at this site (a done-when "page"), each
 * checked the way the site is and written as the site's own check. A page
 * that answers closes what waits on it.
 */
async function checkWaitingPages(
  db: Firestore,
  grant: ReturnType<typeof sourceAdapterGrant>,
  projectId: string,
  sourceId: string,
  now: Date,
  deps: ReadDeps,
): Promise<number> {
  const urls = await pagesWaitingOn(db, projectId, sourceId);
  const inputs: EventInput[] = [];
  for (const url of urls) {
    const result = await checkAddress(url, { ...deps.site, now: () => now });
    const status =
      result.status === "checked" ? (result.check.site?.status ?? null) : null;
    const answered = status !== null && status < 400;
    const name = pageCheckName(url);
    inputs.push({
      clientId: `page:${name.slice(-8)}:${answered ? "pass" : "fail"}:${day(now)}`,
      kind: "check",
      title: clip(
        `Page answers: ${status === null ? "no answer" : status} at ${url}`,
      ),
      sourceId,
      url,
      data: { name, result: answered ? "pass" : "fail", simulated: false },
    });
  }
  if (!inputs.length) {
    return 0;
  }
  const { recorded } = await writeEvents(db, grant, projectId, inputs, now);
  return recorded;
}

/** "Hosted on Lovable, per its address", when the address alone says so. */
function hostedLine(url: string): FactLine[] {
  let host: string | null = null;
  try {
    host = hostedOn(new URL(url));
  } catch {
    host = null;
  }
  return host
    ? [
        {
          name: "hosted",
          text: `Hosted on ${host}, per its address`,
          source: url,
        },
      ]
    : [];
}

/** How a source is read by the public readers, or null when it isn't one of theirs. */
export async function publicReaderOf(
  source: Pick<RecordSource, "kind" | "url">,
  deps: ReadDeps = {},
): Promise<PublicReader | null> {
  if (!source.url) {
    return null;
  }
  let url: URL;
  try {
    url = new URL(source.url);
  } catch {
    return null;
  }
  const known = recognizePublic(url);
  if (known) {
    return known.reader;
  }
  // A store on its own domain: Shopify answers its public product list there.
  return source.kind === "store" &&
    (await isShopifyStore(url, {
      fetcher: deps.publicFetcher,
      robots: deps.robots,
    }))
    ? "shopify"
    : null;
}

/**
 * Read a channel, package, store, events page or campaign now and write what
 * its service showed: dated work as events, its numbers as measures when they
 * changed, and every line with its address. Writing the same read twice adds nothing.
 */
export async function readPublicInto(
  db: Firestore,
  uid: string,
  projectId: string,
  source: RecordSource,
  now: Date,
  deps: ReadDeps = {},
): Promise<{
  events: number;
  read: boolean;
  name: string | null;
  description: string | null;
}> {
  // Not confirmed yet: nothing is read until its own page shows the code.
  const reader = source.proof ? null : await publicReaderOf(source, deps);
  if (!reader || !source.url) {
    return { events: 0, read: false, name: null, description: null };
  }
  const known = await sourceFactsOf(db, projectId, source.id);
  const since = historySince(now, known?.readAt ?? null, deps.fullHistory);
  const read = await readPublicSource(
    reader,
    { id: source.id, url: source.url, label: source.label },
    { fetcher: deps.publicFetcher, robots: deps.robots, now, since },
  );
  if (!read) {
    return { events: 0, read: false, name: null, description: null };
  }
  const grant = sourceAdapterGrant(uid, projectId, source.id, reader);
  if (read.refused) {
    // Its host's rules keep it from automated readers: the one line says so.
    await writeSourceFacts(db, grant, projectId, {
      sourceId: source.id,
      kind: source.kind,
      readAt: now.toISOString(),
      lines: [...read.lines],
      picture: null,
      values: known?.values ?? {},
    });
    return { events: 0, read: false, name: null, description: null };
  }
  const measures = changedMeasures(
    source.id,
    source.url,
    known?.values ?? {},
    read.measures.map((m) => ({ ...m })),
    now,
  );
  const { recorded } = await writeEvents(
    db,
    grant,
    projectId,
    [...read.events, ...measures.inputs],
    now,
  );
  await writeSourceFacts(db, grant, projectId, {
    sourceId: source.id,
    kind: source.kind,
    readAt: now.toISOString(),
    lines: read.lines.slice(0, 40).map((line) => ({
      name: line.name.slice(0, 60),
      text: clip(line.text, 400),
      source: line.source.slice(0, 2048),
    })),
    picture: null,
    values: measures.values,
  });
  return {
    events: recorded,
    read: true,
    name: read.name,
    description: read.description,
  };
}

/** What a full read of one repository found, and what writing it would add. */
export interface RepoPreview {
  readonly commits: number;
  readonly agentCommits: number;
  readonly releases: number;
  readonly deploys: number;
  /** Events a write would add. */
  readonly events: number;
  /** Earlier commits a write would add agent help to. */
  readonly agentsAdded: number;
  readonly capped: boolean;
  readonly limited: boolean;
}

/** Read a repository's whole twelve weeks and say what writing it would add; writes nothing. */
export async function previewRepoRead(
  db: Firestore,
  uid: string,
  projectId: string,
  source: RecordSource,
  fullName: string,
  now: Date,
  deps: ReadDeps = {},
): Promise<RepoPreview> {
  const repo = await readGitHubRepo(fullName, {
    ...deps,
    now,
    since: historySince(now, null, true),
  });
  const events = repoEvents(source.id, repo);
  const recorded = await readRecordedByClientId(
    db,
    sourceAdapterGrant(uid, projectId, source.id, "github"),
    projectId,
    events.map((event) => event.clientId),
  );
  const commits = repo.commits ?? [];
  return {
    commits: commits.length,
    agentCommits: commits.filter((c) => c.agents.length).length,
    releases: repo.releases.length,
    deploys: repo.deployments.length,
    events: events.filter((e) => !recorded.has(e.clientId)).length,
    agentsAdded: events.filter(
      (e) =>
        e.kind === "commit" &&
        e.data !== undefined &&
        recorded.get(e.clientId)?.data === null,
    ).length,
    capped: repo.commitsCapped,
    limited: repo.limited,
  };
}
