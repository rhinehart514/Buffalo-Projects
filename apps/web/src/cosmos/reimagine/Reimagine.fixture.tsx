"use client";

import { BuyersMap, type Neighborhood } from "./BuyersMap";
import { FinishedWork, type FinishedItem } from "./FinishedWork";

const REPO = "https://github.com/rhinehart514/buffalo-projects";
const RR = "https://github.com/rhinehart514/RodentRadar";

// Buffalo 311 (data.buffalony.gov, whkc-e5vr), reason "Rodent_Pest Control",
// opened in 2023. Locations are the median of each neighborhood's geocoded
// requests. Pulled 2026-11-10; the dataset stops in May 2024.
const PLACES: readonly Neighborhood[] = [
  {
    name: "Broadway Fillmore",
    complaints: 300,
    traps: 49,
    lat: 42.8896,
    lon: -78.8446,
  },
  {
    name: "North Park",
    complaints: 201,
    traps: 1,
    lat: 42.9487,
    lon: -78.8663,
  },
  {
    name: "Kensington-Bailey",
    complaints: 195,
    traps: 12,
    lat: 42.937,
    lon: -78.8154,
  },
  { name: "Lovejoy", complaints: 181, traps: 6, lat: 42.8919, lon: -78.8079 },
  {
    name: "Schiller Park",
    complaints: 173,
    traps: 2,
    lat: 42.9138,
    lon: -78.8069,
  },
  {
    name: "Masten Park",
    complaints: 173,
    traps: 27,
    lat: 42.9079,
    lon: -78.857,
  },
  {
    name: "South Park",
    complaints: 168,
    traps: 10,
    lat: 42.8434,
    lon: -78.8184,
  },
  {
    name: "Hopkins-Tifft",
    complaints: 156,
    traps: 23,
    lat: 42.8446,
    lon: -78.8279,
  },
  { name: "Kenfield", complaints: 156, traps: 1, lat: 42.9268, lon: -78.8135 },
  {
    name: "Delavan Grider",
    complaints: 135,
    traps: 23,
    lat: 42.9221,
    lon: -78.826,
  },
  {
    name: "Kaisertown",
    complaints: 131,
    traps: 16,
    lat: 42.8698,
    lon: -78.8079,
  },
  {
    name: "Genesee-Moselle",
    complaints: 116,
    traps: 4,
    lat: 42.9139,
    lon: -78.8194,
  },
  {
    name: "Fillmore-Leroy",
    complaints: 114,
    traps: 6,
    lat: 42.934,
    lon: -78.8366,
  },
  {
    name: "University Heights",
    complaints: 108,
    traps: 5,
    lat: 42.9494,
    lon: -78.8232,
  },
  {
    name: "Riverside",
    complaints: 108,
    traps: 12,
    lat: 42.9493,
    lon: -78.9035,
  },
  {
    name: "Fruit Belt",
    complaints: 107,
    traps: 36,
    lat: 42.899,
    lon: -78.8582,
  },
  { name: "MLK Park", complaints: 102, traps: 21, lat: 42.9108, lon: -78.8339 },
  {
    name: "Seneca-Cazenovia",
    complaints: 100,
    traps: 4,
    lat: 42.8584,
    lon: -78.8105,
  },
  { name: "West Side", complaints: 86, traps: 0, lat: 42.9071, lon: -78.8886 },
  {
    name: "Pratt-Willert",
    complaints: 81,
    traps: 20,
    lat: 42.8903,
    lon: -78.8586,
  },
  { name: "Hamlin Park", complaints: 80, traps: 6, lat: 42.9225, lon: -78.848 },
  {
    name: "Elmwood Bidwell",
    complaints: 73,
    traps: 6,
    lat: 42.9215,
    lon: -78.8752,
  },
  {
    name: "Upper West Side",
    complaints: 67,
    traps: 4,
    lat: 42.9198,
    lon: -78.8946,
  },
  {
    name: "Central Park",
    complaints: 65,
    traps: 6,
    lat: 42.9448,
    lon: -78.8383,
  },
  { name: "First Ward", complaints: 61, traps: 9, lat: 42.8681, lon: -78.8629 },
  {
    name: "Elmwood Bryant",
    complaints: 54,
    traps: 1,
    lat: 42.9082,
    lon: -78.8722,
  },
  {
    name: "Seneca Babcock",
    complaints: 50,
    traps: 10,
    lat: 42.8724,
    lon: -78.8371,
  },
  {
    name: "Grant-Amherst",
    complaints: 46,
    traps: 0,
    lat: 42.9407,
    lon: -78.8899,
  },
  { name: "Parkside", complaints: 38, traps: 1, lat: 42.9409, lon: -78.8587 },
  {
    name: "Lower West Side",
    complaints: 31,
    traps: 2,
    lat: 42.8976,
    lon: -78.8875,
  },
  { name: "Allentown", complaints: 22, traps: 0, lat: 42.8983, lon: -78.8804 },
];

// The posting, pay and commits are real. The PR in item 3 is made up (*).
const ITEMS: readonly FinishedItem[] = [
  {
    id: "mtb",
    line: "Application: M&T Bank, Senior Software Engineer",
    to: "M&T Bank · $97,100–161,800 · posted Nov 3",
    why: "4 of the 6 things they ask for are in your commits",
    title: "Senior Software Engineer, Enterprise Design System",
    body: [
      "I build and run Buffalo Projects, a TypeScript and React app with about 344 commits in the last four weeks. Most of the recent work is the kind this role describes: a shared token and component system that every page draws from.",
      "Last week I cut production deploys from 11 minutes to 7 and made silent build failures fail loudly. I'd bring the same habits to a design system other teams depend on.",
    ],
    evidence: [
      {
        claim: "TypeScript and React",
        proof: "344 commits, Oct 13 – Nov 9",
        href: REPO,
      },
      {
        claim: "Design system",
        proof: "Token sheets commit, Nov 6",
        href: `${REPO}/commits/main`,
      },
      {
        claim: "Node.js",
        proof: "Job pages render on demand, Nov 9",
        href: `${REPO}/commits/main`,
      },
      {
        claim: "CI/CD",
        proof: "Unfroze production, Nov 9",
        href: `${REPO}/commits/main`,
      },
    ],
    gaps: "Not in your work: Angular, Vue, Figma. The letter doesn’t claim them.",
    send: "Send application",
  },
  {
    id: "rr-fruit-belt",
    line: "RodentRadar: post for the Fruit Belt",
    to: "Fruit Belt neighborhood post",
    why: "36 people there asked the city for a rodent trap in 2023",
    title: "36 of your neighbors asked the city for a rat trap.",
    body: [
      "A trap catches one. RodentRadar shows you where they get in: put the sensors out, watch the night play back, and see where they travel and nest.",
      "Ships assembled, no setup.",
    ],
    evidence: [
      {
        claim: "36 trap requests, 107 complaints in 2023",
        proof: "Buffalo 311 open data",
        href: "https://data.buffalony.gov/resource/whkc-e5vr",
      },
      {
        claim: "How it works, in your words",
        proof: "rodentradar.vercel.app",
        href: "https://rodentradar.vercel.app",
      },
    ],
    gaps: "The city stopped publishing this data in May 2024.",
    send: "Copy the post",
  },
  {
    id: "rr-fix",
    line: "RodentRadar: deploy fix ready",
    to: "rhinehart514/RodentRadar · PR #48*",
    why: "Your agent fixed it overnight. Tests pass.*",
    title: "Deploy the cPanel build without the missing artifacts folder.*",
    body: [
      "The last three production deploys stopped at the upload step because the artifacts folder isn’t built anymore. This skips it and checks the binary after upload.*",
    ],
    evidence: [
      {
        claim: "3 files changed, 21 lines*",
        proof: "Open the PR",
        href: `${RR}/pulls`,
      },
    ],
    send: "Merge",
  },
  {
    id: "rr-resume",
    line: "RodentRadar: where you stopped",
    to: "Your agent",
    why: "No commits since Nov 5",
    title: "You stopped on search snippets. A branch is still open.",
    body: [
      "Last commit, Nov 5: “Improve search snippets and monitoring answers; feature confirmed customer quote.”",
      "Not merged: add-caught-3-mice, plus nine fix and docs branches. One issue is open.",
    ],
    evidence: [
      {
        claim: "add-caught-3-mice",
        proof: "Open the branch",
        href: `${RR}/tree/add-caught-3-mice`,
      },
    ],
    send: "Start your agent here",
  },
];

export default {
  "B · The finished work": (
    <FinishedWork
      doneOvernight="Tuesday, Nov 10 · 4 things were done for you overnight"
      items={ITEMS}
    />
  ),
  "C · Buyers, where they are": (
    <BuyersMap
      project="RodentRadar"
      source="Buffalo 311 open data, requests opened in 2023. The city stopped publishing in May 2024."
      places={PLACES}
    />
  ),
};
