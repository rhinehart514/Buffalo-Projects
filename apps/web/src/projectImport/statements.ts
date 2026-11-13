// What the Grid can say about a builder's projects, as Record Statements.
// Every statement here is re-checked by the nightly import or an agent run, so
// its `checkedAt` is the last time a machine looked, not the last time the
// owner typed something. Pure and client-safe.

import { checkLabel, checkRanBy, type PostedCheck } from "@buffalo/schema";

import type { ImportedProject } from "./github";
import { choiceFor, isPreviewUrl, type ImportState } from "./model";

import { instantMs } from "@/record/freshness";
import type { Statement } from "@/record/statements";

export function hostOf(url: string): string {
  return url.replace(/^https?:\/\//, "").replace(/\/$/, "");
}

function plural(count: number, one: string, many = `${one}s`): string {
  return `${count.toLocaleString("en-US")} ${count === 1 ? one : many}`;
}

/** The name the owner chose, else the repo name. */
export function projectName(
  state: Pick<ImportState, "choices" | "login">,
  project: ImportedProject,
): string {
  return state.choices[project.fullName]?.title ?? project.name;
}

/** The projects the owner shows on their grid, in import order. */
export function shownProjects(
  state: ImportState,
  checks: readonly PostedCheck[],
): ImportedProject[] {
  const checked = new Set(checks.map((check) => check.repo));
  return state.projects.filter(
    (project) => choiceFor(state, project, checked).show,
  );
}

function projectStatements(
  project: ImportedProject,
  about: string,
  importedAt: number,
): Statement[] {
  const statements: Statement[] = [];
  if (project.liveUrl && !isPreviewUrl(project.liveUrl)) {
    const host = hostOf(project.liveUrl);
    const answered = project.liveStatus !== null && project.liveStatus < 400;
    statements.push({
      id: `${project.fullName}#site`,
      about,
      says: answered
        ? `${host} answered.`
        : project.liveStatus === null
          ? `${host} didn't answer.`
          : `${host} returned ${project.liveStatus}.`,
      source: "site",
      standsBehind: "Buffalo Projects opened the site",
      saidAt: importedAt,
      checkedAt: importedAt,
      holds: answered,
    });
  }
  if (project.commits30d > 0) {
    const pushedAt = instantMs(project.pushedAt) ?? importedAt;
    const agents = project.agentCommits30d;
    const agentShare =
      agents === 0
        ? ""
        : agents >= project.commits30d
          ? ", all by agents"
          : `, ${agents.toLocaleString("en-US")} by agents`;
    const commits = project.commitsCapped
      ? `${project.commits30d.toLocaleString("en-US")}+ commits`
      : plural(project.commits30d, "commit");
    statements.push({
      id: `${project.fullName}#commits`,
      about,
      says: `${commits} on ${plural(project.activeDays30d, "day")} in the last 30${agentShare}.`,
      source: "github",
      standsBehind: "GitHub",
      saidAt: Math.min(pushedAt, importedAt),
      checkedAt: importedAt,
      holds: true,
    });
  }
  const deploy = project.lastDeploy;
  const deployAt = deploy ? instantMs(deploy.at) : null;
  const failed = deploy ? /failure|error/.test(deploy.state) : false;
  const siteSaysEnough = statements.some((item) => item.source === "site");
  // A deploy that went out adds nothing when the site itself was opened.
  if (deploy && deployAt !== null && (failed || !siteSaysEnough)) {
    statements.push({
      id: `${project.fullName}#deploy`,
      about,
      says: failed
        ? `The last ${deploy.environment} deploy failed.`
        : `The last ${deploy.environment} deploy went out.`,
      source: "deploy",
      standsBehind: "GitHub deployments",
      saidAt: deployAt,
      checkedAt: Math.max(deployAt, importedAt),
      holds: !failed,
    });
  }
  return statements;
}

/** The verified poster; an old record's typed name is marked unchecked. */
function standsBehindCheck(check: PostedCheck): string {
  const ranBy = checkRanBy(check);
  return ranBy.unchecked ? `${ranBy.name} (unchecked)` : ranBy.name;
}

function checkStatement(check: PostedCheck, about: string): Statement | null {
  const at = instantMs(check.runAt);
  if (at === null) {
    return null;
  }
  const label = checkLabel(check);
  return {
    id: `${check.repo}#check-${check.analysis}`,
    about,
    says: `${label}: ${check.verdict}.`,
    source: "agent-check",
    standsBehind: standsBehindCheck(check),
    saidAt: at,
    checkedAt: at,
    holds: check.tone !== "no",
    simulated: check.simulated === true,
  };
}

/** Everything the Grid can currently stand behind for the projects on show. */
export function gridStatements(
  state: ImportState,
  checks: readonly PostedCheck[],
): Statement[] {
  const importedAt = instantMs(state.importedAt);
  if (importedAt === null) {
    return [];
  }
  // Busiest first, so a Record leads with the work that is moving.
  const shown = shownProjects(state, checks).sort(
    (a, b) => b.commits30d - a.commits30d,
  );
  const names = new Map(
    shown.map((project) => [project.fullName, projectName(state, project)]),
  );
  const statements = shown.flatMap((project) =>
    projectStatements(
      project,
      names.get(project.fullName) ?? project.name,
      importedAt,
    ),
  );
  for (const check of checks) {
    const about = names.get(check.repo);
    const statement = about ? checkStatement(check, about) : null;
    if (statement) {
      statements.push(statement);
    }
  }
  return statements;
}
