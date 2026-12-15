import "server-only";

// A reading with no account (the agent's link, /projects?bring=…): one public
// GitHub repository read now and measured exactly as a kept project is, by
// the same readings, measures and agent help, and stored nowhere. It is what
// GitHub shows anyone, so it shows nothing about a person; keeping it is the
// owner's own sign-in, which attaches the repository and reads it again.

import type { RecordEvent, RecordSource, RecordStage } from "@buffalo/schema";

import { stageFrom } from "../core";
import { readingsFrom, type ProjectReadings } from "../readings";
import { repoFullName } from "../repoName";

import {
  GitHubLimited,
  GitHubMissing,
  readGitHubRepo,
  type GitHubReadDeps,
} from "./github";
import { repoEvents } from "./write";

/** A reading stays this long, so a reload or a second visitor reads nothing new. */
const CACHE_MS = 30 * 60_000;
const CACHE_LIMIT = 300;

const SOURCE_ID = "preview-repo";
const PROJECT_ID = "preview";
const NO_HASH = "0".repeat(64);

export interface RepoPreview {
  readonly fullName: string;
  readonly name: string;
  /** What the repository says it is, on GitHub; null when it says nothing. */
  readonly description: string | null;
  readonly url: string;
  readonly homepage: string | null;
  readonly stage: RecordStage;
  readonly readings: ProjectReadings;
  /** GitHub stopped the read partway: the charts show what was read. */
  readonly limited: boolean;
  /** The read stopped at its commit cap before twelve weeks back. */
  readonly capped: boolean;
}

export type PreviewResult =
  | { readonly status: "read"; readonly preview: RepoPreview }
  | { readonly status: "missing" | "limited" | "invalid" };

const cache = new Map<string, { at: number; result: PreviewResult }>();

function remember(key: string, at: number, result: PreviewResult) {
  if (cache.size >= CACHE_LIMIT) {
    const oldest = cache.keys().next().value;
    if (oldest !== undefined) {
      cache.delete(oldest);
    }
  }
  cache.set(key, { at, result });
}

export function forgetPreviews(): void {
  cache.clear();
}

/** Read one public repository's twelve weeks into readings, storing nothing. */
export async function previewRepo(
  name: string,
  deps: GitHubReadDeps = {},
): Promise<PreviewResult> {
  const fullName = repoFullName(name);
  if (!fullName) {
    return { status: "invalid" };
  }
  const now = deps.now ?? new Date();
  const key = fullName.toLowerCase();
  const hit = cache.get(key);
  if (hit && now.getTime() - hit.at < CACHE_MS) {
    return hit.result;
  }
  let result: PreviewResult;
  try {
    const repo = await readGitHubRepo(fullName, { ...deps, now });
    const at = now.toISOString();
    const source: RecordSource = {
      id: SOURCE_ID,
      projectId: PROJECT_ID,
      kind: "repo",
      key: `repo:github.com/${repo.fullName.toLowerCase()}`,
      label: repo.fullName,
      url: repo.url,
      countsPublicly: true,
      attachedBy: { kind: "system", job: "preview" },
      attachedAt: at,
    };
    const events: RecordEvent[] = repoEvents(SOURCE_ID, repo).map(
      (input, index) => ({
        id: `e${index}`,
        projectId: PROJECT_ID,
        kind: input.kind,
        title: input.title,
        body: null,
        at: input.at ?? at,
        recordedAt: at,
        actor: { kind: "source", sourceId: SOURCE_ID, adapter: "github" },
        holderId: null,
        sourceId: SOURCE_ID,
        url: input.url ?? null,
        data: input.data ?? null,
        contentHash: NO_HASH,
        supersedeKey: null,
        loopId: null,
        expiresAt: null,
        published: false,
      }),
    );
    result = {
      status: "read",
      preview: {
        fullName: repo.fullName,
        name: repo.name,
        description: repo.description,
        url: repo.url,
        homepage: repo.homepage,
        stage: stageFrom(events, [source]),
        readings: readingsFrom([source], events, now, { readAt: [at] }),
        limited: repo.limited,
        capped: repo.commitsCapped,
      },
    };
    // A read GitHub cut short is not kept: the next visit tries again.
    if (repo.limited) {
      return result;
    }
  } catch (error) {
    if (error instanceof GitHubMissing) {
      result = { status: "missing" };
    } else if (error instanceof GitHubLimited) {
      return { status: "limited" };
    } else {
      throw error;
    }
  }
  remember(key, now.getTime(), result);
  return result;
}
