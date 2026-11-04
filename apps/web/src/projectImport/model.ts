// What a builder's imported projects look like once they are on Buffalo
// Projects: which ones show, the checks an agent has run on each, and what
// needs the owner first. Pure and client-safe; storage lives in store.ts.

import { z } from "zod";

import type { DeployMark, ImportedProject } from "./github";

/** The founder pack an owner's own agent runs, one column each on the grid. */
export const ANALYSES = [
  { key: "rivals", label: "Rivals" },
  { key: "buyers", label: "Buyers" },
  { key: "pricing", label: "Pricing" },
  { key: "economics", label: "Economics" },
  { key: "board", label: "Board" },
  { key: "smoke", label: "Smoke" },
] as const;

export type AnalysisKey = (typeof ANALYSES)[number]["key"];
export const analysisKeys = ANALYSES.map((analysis) => analysis.key) as [
  AnalysisKey,
  ...AnalysisKey[],
];

/** Older than this, a check shows grey until it is run again. */
export const CHECK_STALE_DAYS = 30;

export const projectCheckSchema = z.object({
  /** owner/repo, as GitHub names it. */
  repo: z.string().regex(/^[\w.-]+\/[\w.-]+$/),
  analysis: z.enum(analysisKeys),
  /** The cell: a few words, e.g. "50% buy" or "Fund if". */
  verdict: z.string().trim().min(1).max(24),
  tone: z.enum(["yes", "if", "no"]),
  /** 0..1 when the verdict is a measure; omitted when it is a word. */
  value: z.number().min(0).max(1).optional(),
  /** What the inspector shows: the finding in a sentence or three. */
  detail: z.string().trim().max(1200).default(""),
  /** Where it came from, shown as the footnote. */
  source: z.string().trim().max(200).default(""),
  /** True when buyers or numbers were simulated, so the page says so. */
  simulated: z.boolean().default(false),
  nextStep: z.string().trim().max(200).optional(),
  runAt: z.string().datetime(),
  runBy: z.string().trim().max(60).default("your agent"),
});

export type ProjectCheck = z.infer<typeof projectCheckSchema>;

export const projectChoiceSchema = z.object({
  show: z.boolean(),
  /** Display name for the project; defaults to the repo name. */
  title: z.string().trim().min(1).max(60).optional(),
  /** On the owner's public profile. Off until the owner turns it on. */
  public: z.boolean().optional(),
  /** Parked. Shown apart, with a dashed edge; public ones invite help. */
  backBurner: z.boolean().optional(),
});

export type ProjectChoice = z.infer<typeof projectChoiceSchema>;

export interface ImportState {
  login: string;
  importedAt: string;
  source: "oauth" | "push";
  projects: ImportedProject[];
  choices: Record<string, ProjectChoice>;
  /** Present while a public, read-only link to the grid exists. */
  shareToken?: string | null;
}

export function checkId(repo: string, analysis: AnalysisKey): string {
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
  text: string;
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
        item: { repo: project.fullName, text: `${host} ${what}.` },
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

export function stageLabel(project: ImportedProject): string {
  if (isPreviewUrl(project.liveUrl)) {
    return "Preview only";
  }
  if (project.stage === "live") {
    return "Live";
  }
  if (project.stage === "building") {
    return "Building";
  }
  return "Quiet";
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
