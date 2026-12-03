// What a builder's imported projects look like once they are on Buffalo
// Projects: which ones show, the checks an agent has run on each, and what
// needs the owner first. Pure and client-safe; storage lives in store.ts.

import { type CheckKey, type ProjectCheck } from "@buffalo/schema";
import { z } from "zod";

import {
  importedProjectSchema,
  type DeployMark,
  type ImportedProject,
} from "./github";

/** Older than this, a check shows grey until it is run again. */
export const CHECK_STALE_DAYS = 30;

/**
 * How far a project is let out, narrowest first. Each level includes the ones
 * before it: a public project still opens from a link.
 */
export const sharingLevelSchema = z.enum(["private", "team", "link", "public"]);
export type SharingLevel = z.infer<typeof sharingLevelSchema>;

/**
 * The address the owner gave for a project, and what it answered when it was
 * last read. Only the server writes it: when the owner gives the address, and
 * every night after. A stored one that no longer reads is dropped, not fatal.
 */
export const projectSiteSchema = z.object({
  url: z.string().url().max(500),
  status: z.number().int().nullable(),
  checkedAt: z.string(),
});
export type ProjectSite = z.infer<typeof projectSiteSchema>;

export const projectChoiceSchema = z.object({
  show: z.boolean(),
  /** Display name for the project; defaults to the repo name. */
  title: z.string().trim().min(1).max(60).optional(),
  /** The owner's one line about it. Shown instead of what its page says. */
  description: z.string().trim().min(1).max(140).optional(),
  /** On the owner's public profile. Off until the owner turns it on. */
  public: z.boolean().optional(),
  /** Parked. Shown apart, with a dashed edge. */
  backBurner: z.boolean().optional(),
  /** How far the owner has let it out. Unset reads from `public`. */
  sharing: sharingLevelSchema.optional(),
  /** People the owner named as on it, beyond those who commit to it. */
  team: z.array(z.string().trim().min(1).max(80)).max(20).optional(),
  /** A picture the owner put up for it. Shown instead of the page's own. */
  picture: z.string().url().max(1000).optional(),
  /** Server-owned: never taken from a request. */
  site: projectSiteSchema.optional().catch(undefined),
});

export type ProjectChoice = z.infer<typeof projectChoiceSchema>;

/** The level a choice stands at. Before levels existed there was only `public`. */
export function sharingOf(choice: ProjectChoice): SharingLevel {
  return choice.sharing ?? (choice.public ? "public" : "private");
}

/** The same choice at a new level, with `public` kept true to it. */
export function atLevel(
  choice: ProjectChoice,
  sharing: SharingLevel,
): ProjectChoice {
  return {
    ...choice,
    sharing,
    public: sharing === "public",
  };
}

export const importStateSchema = z.object({
  login: z.string(),
  importedAt: z.string(),
  source: z.enum(["oauth", "push"]),
  projects: z.array(importedProjectSchema),
  choices: z.record(z.string(), projectChoiceSchema).default({}),
  shareToken: z.string().nullish(),
  /**
   * Things the owner made that are not repositories, added by their address.
   * Kept apart from `projects`, which every GitHub read replaces whole.
   */
  linked: z.array(importedProjectSchema).max(40).default([]),
  /**
   * Which Work Project each entry is, by the entry's id. The server writes it
   * when either side is made, so a read that replaces `projects` never loses
   * it, and a person's choices can't point an entry at someone else's record.
   */
  workProjectIds: z.record(z.string(), z.string().min(1).max(200)).default({}),
});
export type ImportState = Omit<
  z.infer<typeof importStateSchema>,
  "projects" | "linked" | "workProjectIds"
> & {
  projects: ImportedProject[];
  linked?: ImportedProject[];
  workProjectIds?: Record<string, string>;
};

/** The owner segment of a project that was added by its address. */
export const LINKED_OWNER = "link";

/** One of the person's projects by its id, whichever way it got here. */
export function findProject(
  state: ImportState,
  id: string,
): ImportedProject | undefined {
  return [...state.projects, ...(state.linked ?? [])].find(
    (project) => project.fullName === id,
  );
}

/** The Work Project a Grid entry is, once one has been tied to it. */
export function workProjectIdOf(
  state: Pick<ImportState, "workProjectIds">,
  gridId: string,
): string | undefined {
  return state.workProjectIds?.[gridId];
}

/** The Grid entry a Work Project is, by the id stored when they were tied. */
export function gridIdOf(
  state: Pick<ImportState, "workProjectIds">,
  workProjectId: string,
): string | undefined {
  return Object.entries(state.workProjectIds ?? {}).find(
    ([, id]) => id === workProjectId,
  )?.[0];
}

/** One of the person's Grid entries by the Work Project it is. */
export function findByWorkProject(
  state: ImportState,
  workProjectId: string,
): ImportedProject | undefined {
  const gridId = gridIdOf(state, workProjectId);
  return gridId ? findProject(state, gridId) : undefined;
}

export function checkId(repo: string, analysis: CheckKey): string {
  return `${repo.replace("/", "~")}~${analysis}`;
}

/**
 * Show what the owner works on; leave out what only someone else commits to
 * and anything quiet with nothing live. The owner flips any of these.
 */
const HOSTED_SUBDOMAIN =
  /\.(vercel\.app|netlify\.app|github\.io|pages\.dev|onrender\.com|fly\.dev)$/i;

/** A per-deploy Vercel address (name-<hash with a digit>-scope.vercel.app), not a project's home. */
export function isPreviewUrl(url: string | null): boolean {
  return Boolean(
    url && /-(?=[a-z0-9]*\d)[a-z0-9]{8,10}-[\w-]+\.vercel\.app/i.test(url),
  );
}

export function hasOwnDomain(url: string | null): boolean {
  if (!url) {
    return false;
  }
  try {
    return !HOSTED_SUBDOMAIN.test(new URL(url).hostname);
  } catch {
    return false;
  }
}

/**
 * Start with what is plainly the owner's: alive, they commit to it, and it is
 * either under their own account or lives at its own domain. Org repos on
 * hosted subdomains are often client work, so they start off the grid. Anything
 * an agent has already checked starts on it. The owner flips any of these.
 */
export function defaultChoice(
  project: ImportedProject,
  login: string,
  hasChecks = false,
): ProjectChoice {
  if (hasChecks) {
    return { show: true };
  }
  const lower = login.toLowerCase();
  const theirs =
    project.people.length === 0 ||
    project.people.some((person) => person.toLowerCase() === lower);
  const owned = project.owner.toLowerCase() === lower;
  const alive =
    project.commits30d > 0 ||
    (project.liveStatus !== null && project.liveStatus < 400);
  return { show: alive && theirs && (owned || hasOwnDomain(project.liveUrl)) };
}

export function choiceFor(
  state: Pick<ImportState, "choices" | "login">,
  project: ImportedProject,
  checkedRepos?: ReadonlySet<string>,
): ProjectChoice {
  return (
    state.choices[project.fullName] ??
    defaultChoice(
      project,
      state.login,
      checkedRepos?.has(project.fullName) ?? false,
    )
  );
}

export interface NeedsYou {
  repo: string;
  /** The full fact, for the agent that fixes it. */
  text: string;
  /** The same fact in a few plain words, for the person. */
  label: string;
  /** The address it is about, when it is about the site. */
  host?: string;
}

/** What a site's answer means to someone who isn't a developer. */
function siteWords(status: number | null): string {
  if (status === null) {
    return "Site doesn’t load";
  }
  if (status === 429) {
    return "Site is blocking visitors (429)";
  }
  if (status === 404 || status === 410) {
    return `Site is down (${status})`;
  }
  return `Site answered ${status}`;
}

/** The few things worth the owner's attention, worst first. */
export function needsYou(
  projects: ImportedProject[],
  choices: (project: ImportedProject) => ProjectChoice,
): NeedsYou[] {
  const items: { rank: number; item: NeedsYou }[] = [];
  for (const project of projects) {
    if (!choices(project).show) {
      continue;
    }
    const name = choices(project).title ?? project.name;
    const failedRun = leadingFailures(project.deployHistory);
    if (failedRun >= 2) {
      items.push({
        rank: 0,
        item: {
          repo: project.fullName,
          text: `${name}'s production deploys have failed ${failedRun} in a row.`,
          label: `Last ${failedRun} deploys failed`,
        },
      });
    } else if (
      project.lastDeploy &&
      /failure|error/.test(project.lastDeploy.state)
    ) {
      items.push({
        rank: 1,
        item: {
          repo: project.fullName,
          text: `${name}'s last production deploy failed.`,
          label: "Last deploy failed",
        },
      });
    }
    if (
      project.liveUrl &&
      (project.liveStatus === null || project.liveStatus >= 400)
    ) {
      const host = project.liveUrl
        .replace(/^https?:\/\//, "")
        .replace(/\/$/, "");
      const what =
        project.liveStatus === null
          ? "doesn't answer"
          : `returns ${project.liveStatus}`;
      items.push({
        rank: 0,
        item: {
          repo: project.fullName,
          text: `${host} ${what}.`,
          label: siteWords(project.liveStatus),
          host,
        },
      });
    }
  }
  return items.sort((a, b) => a.rank - b.rank).map((entry) => entry.item);
}

export function leadingFailures(history: DeployMark[]): number {
  let count = 0;
  for (const mark of history) {
    if (mark !== "f") {
      break;
    }
    count += 1;
  }
  return count;
}

export function checkAgeDays(
  check: Pick<ProjectCheck, "runAt">,
  now: Date = new Date(),
): number {
  return Math.max(
    0,
    Math.floor((now.getTime() - Date.parse(check.runAt)) / 86_400_000),
  );
}

/** 1 when fresh, fading toward 0.45 as the check nears stale. */
export function checkOpacity(
  check: Pick<ProjectCheck, "runAt">,
  now: Date = new Date(),
): number {
  const age = checkAgeDays(check, now);
  if (age >= CHECK_STALE_DAYS) {
    return 0.35;
  }
  return Math.round((1 - (age / CHECK_STALE_DAYS) * 0.55) * 100) / 100;
}

export function ago(iso: string, now: Date = new Date()): string {
  const minutes = Math.max(
    0,
    Math.floor((now.getTime() - Date.parse(iso)) / 60_000),
  );
  if (minutes < 60) {
    return `${Math.max(1, minutes)}m`;
  }
  const hours = Math.floor(minutes / 60);
  if (hours < 24) {
    return `${hours}h`;
  }
  return `${Math.floor(hours / 24)}d`;
}
