"use client";

import { RecordLens, type RecordLensModel } from "./RecordLens";

// Same material as ProfileWorkspace fixtures. Anything marked * is made up.
const model: RecordLensModel = {
  person: "Jacob Rhinehart",
  waiting: {
    question: "RodentRadar’s production deploys have failed 3 in a row.*",
    context: "RodentRadar, seen on the nightly check",
  },
  statements: [
    {
      id: "bp-site",
      about: "Buffalo Projects",
      says: "buffaloprojects.com answered.",
      behind: "Buffalo Projects opened the site · checked today",
      weight: 1,
      holds: true,
    },
    {
      id: "bp-commits",
      about: "Buffalo Projects",
      says: "344 commits on 28 days in the last 30, 94 by agents.",
      behind: "GitHub · checked today",
      weight: 1,
      holds: true,
      answers: "You asked for TypeScript and React",
    },
    {
      id: "bp-deploy",
      about: "Buffalo Projects",
      says: "Deploys take 7 minutes, down from 11.",
      behind: "Commit, Nov 9 · checked today",
      weight: 1,
      holds: true,
      answers: "You asked for Node.js and CI/CD",
    },
    {
      id: "bp-tokens",
      about: "Buffalo Projects",
      says: "Token sheets and the toggle primitive kept in their checked homes.",
      behind: "Commit, Nov 6 · checked today",
      weight: 0.95,
      holds: true,
      answers: "The role is a design system",
    },
    {
      id: "rr-deploy",
      about: "RodentRadar",
      says: "The last Production deploy failed.*",
      behind: "GitHub deployments · checked today",
      weight: 1,
      holds: false,
    },
    {
      id: "rr-buyers",
      about: "RodentRadar",
      says: "Buyers: 50% buy.*",
      behind: "Claude, simulated · checked 3 weeks ago",
      weight: 0.62,
      holds: true,
    },
    {
      id: "croki-site",
      about: "croki",
      says: "croki.app answered.*",
      behind: "Buffalo Projects opened the site · checked 5 weeks ago",
      weight: 0.4,
      holds: true,
    },
    {
      id: "night",
      about: "Tuesday nights",
      says: "Showed RodentRadar at 469 Franklin, Oct 27.*",
      behind: "The room · checked 2 weeks ago",
      weight: 0.75,
      holds: true,
    },
  ],
  readers: [
    {
      id: "mtb",
      name: "M&T Bank",
      detail: "Senior Software Engineer, Enterprise Design System",
      headline: "Four of the six things you asked for are in Jacob’s record.",
      asksMissing: ["Angular and Vue.", "Figma."],
      closes: "made Nov 9, closes Dec 9",
      sees: ["bp-commits", "bp-deploy", "bp-tokens", "bp-site"],
    },
    {
      id: "room",
      name: "The Tuesday room",
      detail: "",
      headline: "Jacob is shipping Buffalo Projects and stuck on RodentRadar.*",
      asksMissing: [],
      closes: "until next Tuesday",
      sees: ["bp-site", "bp-commits", "rr-deploy", "rr-buyers", "night"],
    },
  ],
};

export default {
  "A · Read as you": <RecordLens model={model} />,
  "A · Read as M&T Bank": <RecordLens model={model} initialLens="mtb" />,
};
