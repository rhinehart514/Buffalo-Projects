"use client";

import { ProjectsGrid } from "../../app/(profile)/b/[handle]/components/ProjectsGrid";

import matches from "./projectsGridMatches.json";

import type { GridMatches, ProfileGridRow } from "@/projectImport/profileGrid";

// Real rows from Jacob's GitHub import (Oct 28) and daily commits (Oct 8 to
// Nov 4), with the jobs and events the finders returned on Nov 4.
const found: Record<string, GridMatches> = matches;
const jobs = (skill: string, basis: string): GridMatches => ({
  ...found[skill]!,
  basis,
});
const events = found["events"]!;

const base = {
  stage: "Live",
  isPublic: true,
  backBurner: false,
  repoUrl: null,
  events,
};

const rows: ProfileGridRow[] = [
  {
    ...base,
    repo: "rhinehart514/Buffalo-Projects",
    title: "Buffalo Projects",
    liveUrl: "https://buffaloprojects.com",
    iconHost: "buffaloprojects.com",
    people: ["rhinehart514"],
    commitsByDay: [
      1, 1, 3, 13, 4, 24, 58, 1, 33, 1, 1, 39, 9, 1, 8, 25, 3, 6, 36, 4, 10, 9,
      14, 6, 8, 17, 4, 5,
    ],
    commits30d: 100,
    commitsCapped: true,
    deploys: ["s", "s", "s", "s", "s", "s", "s", "s", "s", "s", "s", "s"],
    jobs: jobs("javascript", "JavaScript"),
  },
  {
    ...base,
    repo: "noahowsh/puckapi",
    title: "puckapi",
    liveUrl: "https://puckapi.com",
    iconHost: "puckapi.com",
    people: ["noahowsh", "rhinehart514"],
    commitsByDay: [
      42, 4, 31, 29, 19, 10, 21, 17, 17, 38, 22, 35, 1, 7, 7, 5, 3, 3, 2, 4, 13,
      8, 5, 1, 11, 6, 4, 6,
    ],
    commits30d: 100,
    commitsCapped: true,
    deploys: ["s", "s", "s", "s", "s", "s", "s", "s", "s", "s", "s", "s"],
    jobs: jobs("python", "Python"),
  },
  {
    ...base,
    repo: "rhinehart514/football-sim",
    title: "football-sim",
    stage: "Building",
    liveUrl: null,
    iconHost: null,
    people: ["rhinehart514"],
    commitsByDay: [
      0, 0, 0, 0, 0, 0, 0, 0, 0, 2, 4, 24, 168, 0, 0, 0, 0, 0, 0, 0, 12, 7, 1,
      0, 0, 0, 0, 0,
    ],
    commits30d: 100,
    commitsCapped: true,
    deploys: [],
    jobs: jobs("python", "Python"),
  },
  {
    ...base,
    repo: "rhinehart514/RodentRadar",
    title: "RodentRadar",
    liveUrl: "https://rodentradar.com",
    iconHost: "rodentradar.com",
    people: ["rhinehart514", "36in36"],
    commitsByDay: [
      0, 12, 0, 0, 0, 0, 0, 2, 4, 2, 0, 5, 2, 0, 3, 0, 0, 0, 10, 0, 4, 0, 0, 0,
      21, 0, 0, 15,
    ],
    commits30d: 49,
    commitsCapped: false,
    deploys: ["f", "f", "f", "f", "f", "f", "f", "f", "f", "f", "f", "f"],
    jobs: jobs("php", "PHP"),
  },
  {
    ...base,
    repo: "rhinehart514/croki",
    title: "croki",
    stage: "Building",
    liveUrl: null,
    iconHost: null,
    people: ["rhinehart514"],
    commitsByDay: [
      0, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0,
      0, 0, 0,
    ],
    commits30d: 1,
    commitsCapped: false,
    deploys: ["s", "s", "s", "s", "s", "s", "f", "f"],
    backBurner: true,
    repoUrl: "https://github.com/rhinehart514/croki",
    jobs: jobs("typescript", "TypeScript"),
  },
  {
    ...base,
    repo: "rhinehart514/localseoskills",
    title: "localseoskills",
    stage: "Quiet",
    liveUrl: null,
    iconHost: null,
    people: ["rhinehart514"],
    commitsByDay: [],
    commits30d: 0,
    commitsCapped: false,
    deploys: [],
    backBurner: true,
    repoUrl: "https://github.com/rhinehart514/localseoskills",
    jobs: null,
  },
];

export default {
  "Row opened": (
    <div className="mx-auto max-w-[1180px] bg-background p-6">
      <ProjectsGrid
        handle="fixture"
        profileUrl="https://buffaloprojects.com/b/jacobrhinehart"
        rows={rows}
        contactHref="https://www.linkedin.com/"
        initialOpen={{ repo: "noahowsh/puckapi", panel: "jobs" }}
      />
    </div>
  ),
  "Public profile": (
    <div className="mx-auto max-w-[1180px] bg-background p-6">
      <ProjectsGrid
        handle="fixture"
        profileUrl="https://buffaloprojects.com/b/jacobrhinehart"
        rows={rows}
        contactHref="https://www.linkedin.com/"
      />
    </div>
  ),
};
