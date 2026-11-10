/**
 * Design data for the profile workspace fixtures. Local only: nothing here is
 * read by the app. Commit counts, the project goal, the postings and their pay
 * are real as of 2026-11-09. Anything marked * in its text is made up.
 */
import { applyMove, openExchange } from "@/exchanges/core";
import type {
  FitsModel,
  HomeWallModel,
  ProjectsModel,
  RecordModel,
  SliceModel,
} from "@/profile/workspace/contracts";
import {
  composeReach,
  composeTracks,
} from "@/profile/workspace/dashboardModel";
import { composeOpen } from "@/profile/workspace/openModel";

/** Commits per day to Buffalo Projects on every branch, 2025-11-10 to 2026-11-09. */
const YEAR_OF_COMMITS: readonly number[] = [
  13, 23, 20, 11, 6, 0, 1, 0, 1, 0, 9, 0, 0, 0, 2, 1, 0, 1, 0, 1, 0, 0, 0, 0, 0,
  8, 0, 0, 0, 4, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 2, 0, 0, 0, 0,
  0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 3, 0, 0, 0, 0, 0,
  0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 33, 14, 0, 0, 0, 0, 7, 11,
  0, 0, 1, 13, 0, 0, 0, 4, 0, 0, 0, 0, 1, 0, 5, 0, 0, 0, 0, 0, 0, 0, 0, 0, 3, 0,
  0, 7, 0, 5, 1, 13, 25, 23, 48, 13, 0, 0, 0, 8, 0, 0, 0, 0, 0, 0, 0, 0, 0, 10,
  0, 13, 9, 0, 0, 0, 0, 9, 6, 24, 14, 4, 4, 0, 0, 2, 4, 0, 0, 0, 22, 3, 0, 1, 3,
  4, 5, 43, 5, 1, 2, 1, 0, 15, 1, 5, 4, 2, 14, 21, 0, 18, 0, 3, 0, 11, 0, 17,
  16, 8, 7, 4, 13, 0, 0, 0, 0, 0, 1, 8, 7, 4, 16, 0, 22, 7, 1, 1, 1, 15, 0, 0,
  0, 0, 9, 2, 0, 0, 0, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0,
  1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 13, 1, 8, 46, 0, 8, 35, 11, 53, 44, 0, 0, 25,
  63, 11, 63, 2, 81, 7, 20, 123, 137, 74, 1, 15, 4, 6, 23, 66, 31, 18, 54, 0,
  32, 48, 0, 151, 111, 77, 1, 17, 115, 169, 103, 147, 49, 7, 1, 18, 4, 1, 1, 10,
  1, 8, 35, 38, 37, 2, 279, 83, 25, 40, 112, 0, 7, 43, 1, 4, 81, 65, 86, 1, 31,
  1, 23, 4, 81, 166, 38, 29, 1, 1, 132, 27, 9, 51, 86, 1, 7, 106, 78, 88, 30,
  50, 28, 30, 44, 68, 172, 298, 189, 4, 31, 125,
];

const REPOSITORY = "https://github.com/rhinehart514/buffalo-projects";

const BUFFALO_PROJECTS = [
  1, 1, 3, 13, 4, 24, 58, 1, 33, 1, 1, 39, 9, 1, 8, 25, 3, 6, 36, 4, 10, 9, 14,
  6, 8, 17, 4, 5,
];
const RODENT_RADAR = [
  0, 12, 0, 0, 0, 0, 0, 2, 4, 2, 0, 5, 2, 0, 3, 0, 0, 0, 10, 0, 4, 0, 0, 0, 21,
  0, 0, 15,
];
const PUCKAPI = [
  42, 4, 31, 29, 19, 10, 21, 17, 17, 38, 22, 35, 1, 7, 7, 5, 3, 3, 2, 4, 13, 8,
  5, 1, 11, 6, 4, 6,
];
const FOOTBALL_SIM = [
  0, 0, 0, 0, 0, 0, 0, 0, 0, 2, 4, 24, 168, 0, 0, 0, 0, 0, 0, 0, 12, 7, 1, 0, 0,
  0, 0, 0,
];
const CROKI = [0, 1, ...Array<number>(26).fill(0)];
const QUIET = Array<number>(28).fill(0);

const OPEN = composeOpen({
  wants: {
    wants: ["users", "clients"],
    terms: {},
    saidAt: "2026-11-07T15:00:00.000Z",
  },
  papers: {
    papers: [{ kind: "taxForm", saidAt: "2026-11-07T15:00:00.000Z" }],
  },
  todayIso: "2026-11-24",
});

const at = (day: number) => new Date(Date.UTC(2026, 10, day, 15));
const EXCHANGES = [
  openExchange(
    {
      kind: "ask",
      subject: "Is Controls Engineer still open?",
      with: { kind: "organization", name: "Moog" },
      sent: true,
    },
    "a1",
    at(21),
  ),
  applyMove(
    applyMove(
      openExchange(
        {
          kind: "agreement",
          subject: "Booking page for the shop",
          with: { kind: "person", name: "Dana Reyes" },
          terms: {
            work: "A booking page.",
            amountCents: 150_000,
            payWithinDays: 30,
          },
          sent: true,
        },
        "g1",
        at(8),
      ),
      { did: "signed", note: "Dana Reyes" },
      "link",
      at(10),
    ),
    { did: "delivered" },
    "owner",
    at(20),
  ),
  applyMove(
    openExchange(
      {
        kind: "ask",
        subject: "Would you try RodentRadar on two routes?",
        with: { kind: "organization", name: "Amherst Pest Control" },
        sent: true,
      },
      "a2",
      at(12),
    ),
    { did: "answered", note: "Yes, send it over." },
    "link",
    at(17),
  ),
];

export const homeWall: HomeWallModel = {
  name: "Jacob Rhinehart",
  wants: {
    chosen: ["users", "clients"],
    line: "Looking for first users. Taking on clients.",
    ask: false,
    prompt: "You said this 3 days ago. Still true?",
  },
  figures: [
    { caption: "Open to you", value: "5", sub: "1 ready now" },
    { caption: "Owed to you", value: "$1,500", sub: "Due Dec 20" },
    { caption: "Waiting on them", value: "2" },
    { caption: "Papers held", value: "1 of 5" },
  ],
  reach: composeReach(OPEN.doors),
  calendar: composeTracks(EXCHANGES, Date.parse("2026-11-24T15:00:00Z")),
  open: OPEN,
  waiting: [
    {
      label: "Moog · waiting for 3 days",
      statement: "Is Controls Engineer still open?",
      detail: "Not answered yet.",
    },
    {
      label: "Dana Reyes · pays by Dec 20",
      statement: "Booking page for the shop",
      figure: "$1,500",
    },
  ],
  connected: true,
  groundLine:
    "1,612 commits across 5 projects in 30 days. A square is 4 commits.",
  questions: [
    {
      id: "fix:rodent",
      question: "RodentRadar’s production deploys have failed 3 in a row.*",
      context: "RodentRadar · seen on the nightly check",
      yes: "Hand it to your agent",
      no: "Not now",
    },
    {
      id: "fix:site",
      question: "puckapi.com returns 503.*",
      context: "puckapi · seen on the nightly check",
      yes: "Hand it to your agent",
      no: "Not now",
    },
  ],
  withAgent: {
    label: "With your agent",
    statement: "Buffalo Projects: Crawlable hub links",
    detail: "claude-code has it.",
  },
  pickUp: {
    label: "Pick up",
    statement: "RodentRadar stopped Sunday, 80 commits in.",
    action: { label: "Open it", href: "/app/projects" },
  },
  night: {
    label: "Tuesday, Nov 10 · 6–9 pm",
    statement: "Build night at 469 Franklin.",
    action: { label: "Details", href: "/cohorts/october-13" },
  },
  staysTrue: {
    statement: "Buffalo Projects: buffaloprojects.com answered, today.",
    groups: [
      {
        about: "Buffalo Projects",
        lines: [
          {
            id: "bp-commits",
            says: "100+ commits on 28 days in the last 30, 94 by agents.",
            behind: "GitHub · checked today",
            weight: 1,
            holds: true,
          },
        ],
      },
      {
        about: "RodentRadar",
        lines: [
          {
            id: "rr-deploy",
            says: "The last Production deploy failed.*",
            behind: "GitHub deployments · checked today",
            weight: 1,
            holds: false,
          },
          {
            id: "rr-buyers",
            says: "Buyers: 50% buy.*",
            behind: "Claude, simulated · checked 3 weeks ago",
            weight: 0.62,
            holds: true,
          },
        ],
      },
      {
        about: "croki",
        lines: [
          {
            id: "croki-site",
            says: "croki.app answered.*",
            behind: "Buffalo Projects opened the site · checked 5 weeks ago",
            weight: 0.4,
            holds: true,
          },
        ],
      },
    ],
    more: { label: "2 more projects on your grid", href: "/app/import" },
  },
  series: YEAR_OF_COMMITS.slice(-30),
  perSquare: 4,
  latestDays: 7,
  marks: ["Oct 11", "Oct 19", "Oct 26", "Nov 2", "Today"],
};

export const projects: ProjectsModel = {
  weekLabels: ["Oct 12", "Oct 19", "Oct 26", "Nov 2 – 8"],
  projects: [
    {
      id: "rodentradar",
      name: "RodentRadar",
      turn: "yours",
      turnWord: "Your turn",
      line: "The demo is tomorrow and the slot isn’t taken.",
      commits: 80,
      fourWeeks: RODENT_RADAR,
      nextMoves: [
        {
          id: "firm",
          title: "Find one pest-control firm to try it for a month*",
          why: "The ask on the project.",
        },
      ],
    },
    {
      id: "buffalo-projects",
      name: "Buffalo Projects",
      turn: "agent",
      turnWord: "An agent’s turn",
      line: "Six sessions are on it, with one file in common.",
      commits: 344,
      fourWeeks: BUFFALO_PROJECTS,
      goal: {
        figure: "8,557",
        says: "search impressions in 28 days. The goal is 100,000 by Nov 30; a square is 1,000.",
        filled: 8.557,
        squares: 100,
      },
      nextMoves: [
        {
          id: "hub-links",
          title: "Crawlable hub links",
          why: "Home has 0 links to /jobs or /events.",
          takenBy: "Claude has it",
        },
        {
          id: "holiday",
          title: "Holiday pages, and open New Year’s Eve Dec 1",
          why: "Before the Nov 28 – Dec 13 peak.",
        },
        {
          id: "full-time",
          title: "/jobs/full-time, and full-time by town",
          why: "Those searches land at position 30–50.",
        },
      ],
    },
    {
      id: "puckapi",
      name: "puckapi",
      turn: "someone",
      turnWord: "Noah’s turn",
      line: "Noah made 385 of the commits, you 36.",
      commits: 371,
      fourWeeks: PUCKAPI,
      nextMoves: [],
    },
    {
      id: "football-sim",
      name: "football-sim",
      turn: "nobody",
      turnWord: "Quiet 6 days",
      line: "Nobody’s turn.",
      commits: 218,
      fourWeeks: FOOTBALL_SIM,
      nextMoves: [],
    },
    {
      id: "croki",
      name: "croki",
      turn: "nobody",
      turnWord: "Quiet 27 days",
      line: "Nobody’s turn.",
      commits: 1,
      fourWeeks: CROKI,
      nextMoves: [],
    },
    {
      id: "goingtobuffalo",
      name: "goingtobuffalo",
      turn: "nobody",
      turnWord: "Live, no commits",
      line: "The site answered this morning.",
      commits: 0,
      fourWeeks: QUIET,
      nextMoves: [],
    },
  ],
};

export const record: RecordModel = {
  statement: "Everything your record is built from, and who can see each part.",
  sources: [
    {
      id: "commits",
      name: "Commits",
      says: "Read from GitHub, on every branch of Buffalo Projects.",
      amount: "5,869 in a year",
      visibility: "slice",
      visibilityWord: "Can go in a slice",
    },
    {
      id: "sessions",
      name: "Agent sessions",
      says: "Work entries your agents logged as they worked.",
      amount: "55 of 56",
      visibility: "slice",
      visibilityWord: "Can go in a slice",
    },
    {
      id: "private",
      name: "One private entry",
      says: "Kept out of everything you send.",
      amount: "1",
      visibility: "only-you",
      visibilityWord: "Only you",
    },
    {
      id: "sites",
      name: "Sites that answer",
      says: "Two sites, asked every morning if they’re still up.",
      amount: "28 mornings*",
      visibility: "slice",
      visibilityWord: "Can go in a slice",
    },
    {
      id: "events",
      name: "Events",
      says: "One slot tomorrow night, if you take it.",
      amount: "1",
      visibility: "room",
      visibilityWord: "The room sees it",
    },
    {
      id: "resume",
      name: "Résumé",
      says: "Not added. Nothing is guessed in its place.",
      amount: "None",
      visibility: "missing",
      visibilityWord: "Add it",
    },
  ],
  closedNote:
    "Public profiles are closed. Nothing here is public. A slice goes to one reader and closes after 30 days.",
};

export const fits: FitsModel = {
  fits: [
    {
      id: "mtb-r91615",
      employer: "M&T Bank",
      role: "Senior Software Engineer, Enterprise Design System",
      pay: "$97,100–161,800",
      posted: "Nov 3",
      asked: 6,
      inRecord: 4,
      verdict: "draft-ready",
      verdictWord: "Draft ready",
      note: "TypeScript, React, Node and CI are there. Angular and Vue aren’t.",
    },
    {
      id: "moog-ai",
      employer: "Moog",
      role: "AI Developer, Commercial Aircraft Group",
      pay: "$100,000–150,000",
      posted: "Oct 27",
      asked: 7,
      inRecord: 2,
      verdict: "answers-needed",
      verdictWord: "2 answers needed",
      note: "Python and JavaScript are there. C# and machine learning aren’t.",
    },
    {
      id: "mtb-r91052",
      employer: "M&T Bank",
      role: "Senior Solutions Developer, UCL Data Platform",
      pay: "$97,100–161,800",
      posted: "Nov 6",
      asked: 7,
      inRecord: 1,
      verdict: "skip",
      verdictWord: "Not worth sending",
      note: "They need SQL and Oracle.",
    },
  ],
  coverage:
    "Checked this morning against 3,168 open roles from 65 sources. Three ask for something in your record. The other 3,165 aren’t shown.",
};

export const slice: SliceModel = {
  reader: "M&T Bank",
  role: "Senior Software Engineer, Enterprise Design System",
  person: "Jacob Rhinehart",
  headline: "Four of the six things you asked for are in Jacob’s record.",
  claims: [
    {
      asked: "You asked for TypeScript and React",
      evidence: "apps/web, 344 commits in 28 days.",
      source: "Open the repository",
      href: REPOSITORY,
    },
    {
      asked: "You asked for Node.js",
      evidence:
        "Job pages render on demand. Deploys take 7 minutes, down from 11.",
      source: "Open the change, Nov 9",
      href: `${REPOSITORY}/commits/main`,
    },
    {
      asked: "The role is a design system",
      evidence:
        "Token sheets and the toggle primitive kept in their checked homes.",
      source: "Open the commit, Nov 6",
      href: `${REPOSITORY}/commits/main`,
    },
    {
      asked: "You mentioned CI/CD",
      evidence: "Unfroze production and made silent build failures loud.",
      source: "Open the commit, Nov 9",
      href: `${REPOSITORY}/commits/main`,
    },
  ],
  missing:
    "Not in this record: Angular and Vue. Figma. Years of experience is Jacob’s own answer, four.*",
  closes: "Made Nov 9 · closes Dec 9",
  fourWeeks: BUFFALO_PROJECTS,
  chartSays:
    "Buffalo Projects. One square is one commit. Four weeks, 344 commits.",
};
