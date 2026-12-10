import "server-only";

// Turns one read of a public source into the record: events the source itself
// stands behind (commits, a release, deploys, a site check, changed numbers)
// and the words it showed (language, license, a price), every one with the
// address it came from. Writing the same read twice adds nothing.

import type { EventInput, RecordSource } from "@buffalo/schema";
import type { Firestore } from "firebase-admin/firestore";

import { RecordRuleBroken } from "../core";
import type { ProbePorts } from "../siteProbe";
import {
  readProjectFacts,
  recordEvents,
  sourceAdapterGrant,
  writeSourceFacts,
  type FactLine,
  type SourceFacts,
} from "../store";

import {
  readGitHubRepo,
  readPagePicture,
  type GitHubReadDeps,
  type GitHubRepo,
  type GitHubRepoDetail,
} from "./github";

import type { BuilderPatch } from "@/builders/service";
import {
  checkAddress,
  type AddressCheckDeps,
} from "@/projectRecord/check/addressCheck";

/** What reading needs from the outside world; tests pass their own. */
export interface ReadDeps extends GitHubReadDeps {
  readonly site?: AddressCheckDeps;
  readonly probePorts?: ProbePorts;
  /** Fills a Builder's empty fields; the Builder service's own by default. */
  readonly patchBuilder?: (uid: string, patch: BuilderPatch) => Promise<void>;
}

const EVENTS_PER_WRITE = 50;
const SITE_CHECK = "Site answers";

function clip(value: string, max = 280): string {
  const trimmed = value.replace(/\s+/gu, " ").trim();
  return trimmed.length > max ? `${trimmed.slice(0, max - 1)}…` : trimmed;
}

function day(now: Date): string {
  return now.toISOString().slice(0, 10);
}

/**
 * Append events, counting only the new ones. A chunk that conflicts (a
 * release renamed since, say) is retried one event at a time, so one changed
 * line never keeps the rest out.
 */
async function writeEvents(
  db: Firestore,
  grant: ReturnType<typeof sourceAdapterGrant>,
  projectId: string,
  inputs: readonly EventInput[],
  now: Date,
): Promise<number> {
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
        }
      }
    }
  }
  return recorded;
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

const plural = (n: number, one: string, many: string) =>
  `${n} ${n === 1 ? one : many}`;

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
    lines.push({
      name: "commits30d",
      text: repo.commitsCapped
        ? "100 or more commits in the last 30 days"
        : `${plural(repo.commits.length, "commit", "commits")} in the last 30 days`,
      source: `${repo.url}/commits`,
    });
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

/** Everything a repository read becomes, written by the repository itself. */
export async function writeRepoRead(
  db: Firestore,
  uid: string,
  projectId: string,
  source: RecordSource,
  repo: GitHubRepoDetail,
  now: Date,
): Promise<number> {
  const grant = sourceAdapterGrant(uid, projectId, source.id, "github");
  const previous =
    (await readProjectFacts(db, projectId)).find(
      (facts) => facts.sourceId === source.id,
    )?.values ?? {};
  const events: EventInput[] = [];
  for (const commit of repo.commits ?? []) {
    events.push({
      clientId: `commit:${commit.sha}`,
      kind: "commit",
      title: clip(commit.message),
      at: commit.at,
      sourceId: source.id,
      url: commit.url,
    });
  }
  if (repo.release) {
    const { tag, name } = repo.release;
    events.push({
      clientId: `release:${tag}`,
      kind: "release",
      title: clip(
        name && name !== tag ? `Released ${tag}: ${name}` : `Released ${tag}`,
      ),
      at: repo.release.at,
      sourceId: source.id,
      url: repo.release.url,
    });
  }
  for (const deployment of repo.deployments) {
    events.push({
      clientId: `deploy:${deployment.id}`,
      kind: "deploy",
      title: clip(`Deployed to ${deployment.environment}`),
      at: deployment.at,
      sourceId: source.id,
      url: deployment.url,
    });
  }
  const measures = changedMeasures(
    source.id,
    repo.url,
    previous,
    [
      {
        key: "stars",
        name: "GitHub stars",
        value: repo.stars,
        title: `${plural(repo.stars, "star", "stars")} on GitHub`,
      },
      {
        key: "openIssues",
        name: "Open issues",
        value: repo.openIssues,
        title: `${plural(repo.openIssues, "open issue", "open issues")} on GitHub`,
      },
      {
        key: "contributors",
        name: "Contributors",
        value: repo.contributors,
        title:
          repo.contributors === null
            ? ""
            : `${plural(repo.contributors, "contributor", "contributors")} on GitHub`,
      },
    ],
    now,
  );
  const recorded = await writeEvents(
    db,
    grant,
    projectId,
    [...events, ...measures.inputs],
    now,
  );
  const facts: SourceFacts = {
    sourceId: source.id,
    kind: "repo",
    readAt: repo.readAt,
    lines: repoFactLines(repo),
    picture: repo.picture,
    values: measures.values,
  };
  await writeSourceFacts(db, grant, projectId, facts);
  return recorded;
}

/** Read a repository now and write what it showed. */
export async function readRepoInto(
  db: Firestore,
  uid: string,
  projectId: string,
  source: RecordSource,
  fullName: string,
  now: Date,
  deps: ReadDeps = {},
  listed?: GitHubRepo,
): Promise<{ events: number; limited: boolean; repo: GitHubRepoDetail }> {
  const repo = await readGitHubRepo(fullName, { ...deps, now, listed });
  const events = await writeRepoRead(db, uid, projectId, source, repo, now);
  return { events, limited: repo.limited, repo };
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
  const events = await writeEvents(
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
  await writeSourceFacts(db, grant, projectId, {
    sourceId: source.id,
    kind: "site",
    readAt: check.checkedAt,
    lines: check.lines.slice(0, 40).map((line) => ({
      name: "site",
      text: clip(line.text, 400),
      source: line.source.slice(0, 2048),
    })),
    picture: await readPagePicture(
      check.site?.finalUrl ?? source.url,
      deps.fetcher,
    ),
    values: {},
  });
  return { events, read: true, name: check.name };
}
