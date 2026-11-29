// The projects grid on a builder's profile: one row per project the owner made
// public, with a trend or an action in every cell, and a deeper layer of the
// Buffalo jobs and events each project points at.
//
// Pure: callers pass the import state and the job and event finders, so the
// page, the owner API and the tests all build rows the same way.

import type { DeployMark, ImportedProject } from "./github";
import {
  choiceFor,
  isPreviewUrl,
  LINKED_OWNER,
  type ImportState,
} from "./model";
import { importedStage, stageWords } from "./productState";

export interface GridMatch {
  id: string;
  title: string;
  /** Employer or host, and a date for events. */
  detail: string;
  href: string;
}

export interface GridMatches {
  /** What the matches were found by, e.g. "TypeScript" or "Builder events". */
  basis: string;
  total: number;
  items: GridMatch[];
}

export interface ProfileGridRow {
  repo: string;
  title: string;
  stage: string;
  liveUrl: string | null;
  /** Hostname for the favicon proxy; null when there is no site to read. */
  iconHost: string | null;
  people: string[];
  /** Up to 30 daily counts, oldest first; empty on imports that predate it. */
  commitsByDay: number[];
  commits30d: number;
  commitsCapped: boolean;
  deploys: DeployMark[];
  isPublic: boolean;
  backBurner: boolean;
  /** GitHub link a contributor can open; null for a private repository. */
  repoUrl: string | null;
  /** What it is, in its own page's or its owner's words. */
  line?: string | null;
  jobs: GridMatches | null;
  events: GridMatches;
}

export interface GridFinders {
  jobsForSkill: (skill: string) => Promise<GridMatches>;
  builderEvents: () => Promise<GridMatches>;
}

/** GitHub language names to the skill tags job postings are read into. */
const SKILL_FOR_LANGUAGE = new Map([
  ["TypeScript", "typescript"],
  ["JavaScript", "javascript"],
  ["Python", "python"],
  ["Swift", "swift"],
  ["Kotlin", "kotlin"],
  ["Java", "java"],
  ["Go", "go"],
  ["Rust", "rust"],
  ["Ruby", "ruby"],
  ["PHP", "php"],
  ["C#", "c#"],
  ["C++", "c++"],
]);

/** The job-posting skill tags a project's languages map to, in its own order. */
export function skillsFor(
  project: Pick<ImportedProject, "languages">,
): { language: string; skill: string }[] {
  return project.languages.flatMap((language) => {
    const skill = SKILL_FOR_LANGUAGE.get(language);
    return skill ? [{ language, skill }] : [];
  });
}

function iconHost(liveUrl: string | null): string | null {
  if (!liveUrl || isPreviewUrl(liveUrl)) {
    return null;
  }
  try {
    return new URL(liveUrl).hostname;
  } catch {
    return null;
  }
}

/**
 * Which of the import's projects belong on the grid. The public profile shows
 * only what the owner made public; the owner sees everything they keep on
 * their Grid, so they can choose.
 */
export function gridProjects(
  state: ImportState,
  audience: "public" | "owner",
): {
  project: ImportedProject;
  title: string;
  isPublic: boolean;
  backBurner: boolean;
}[] {
  // Things added by address or by name count as much as a repository does.
  return [...state.projects, ...(state.linked ?? [])].flatMap((project) => {
    const choice = choiceFor(state, project);
    const isPublic = choice.show && choice.public === true;
    if (!choice.show || (audience === "public" && !isPublic)) {
      return [];
    }
    return [
      {
        project,
        title: choice.title ?? project.name,
        isPublic,
        backBurner: choice.backBurner === true,
      },
    ];
  });
}

/** Active work first, by commits; back-burner rows last. */
function rank(row: ProfileGridRow): number {
  return (row.backBurner ? 1_000_000 : 0) - row.commits30d;
}

export async function profileGridRows(
  state: ImportState,
  audience: "public" | "owner",
  finders: GridFinders,
): Promise<ProfileGridRow[]> {
  const chosen = gridProjects(state, audience);
  if (chosen.length === 0) {
    return [];
  }
  const jobsBySkill = new Map<string, Promise<GridMatches>>();
  const [events, rows] = await Promise.all([
    finders.builderEvents(),
    Promise.all(
      chosen.map(async ({ project, title, isPublic, backBurner }) => {
        // The language with the most Buffalo postings asking for it leads.
        let jobs: GridMatches | null = null;
        for (const { language, skill } of skillsFor(project).slice(0, 3)) {
          const pending = jobsBySkill.get(skill) ?? finders.jobsForSkill(skill);
          jobsBySkill.set(skill, pending);
          const found = await pending;
          if (!jobs || found.total > jobs.total) {
            jobs = { ...found, basis: language };
          }
        }
        const row: Omit<ProfileGridRow, "events"> = {
          repo: project.fullName,
          title,
          stage: stageWords(importedStage(project, Date.now())),
          liveUrl:
            project.liveUrl && !isPreviewUrl(project.liveUrl)
              ? project.liveUrl
              : null,
          iconHost: iconHost(project.liveUrl),
          people: project.people.slice(0, 4),
          commitsByDay: project.commitsByDay ?? [],
          commits30d: project.commits30d,
          commitsCapped: project.commitsCapped,
          deploys: project.deployHistory,
          isPublic,
          backBurner,
          repoUrl:
            project.private || project.owner === LINKED_OWNER
              ? null
              : `https://github.com/${project.fullName}`,
          line: project.description,
          jobs,
        };
        return row;
      }),
    ),
  ]);
  return rows
    .map((row): ProfileGridRow => ({ ...row, events }))
    .sort((a, b) => rank(a) - rank(b));
}
