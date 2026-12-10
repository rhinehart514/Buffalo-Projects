import "server-only";

import type { BuildSeasonLive } from "./liveData";
import type { Piece } from "./Pieces";

import {
  BUILD_SEASON_PIECE_STAGES,
  BUILD_SEASON_PIECE_TITLES,
} from "@/buildSeason/pieces";
import { PUBLISHED_REPORTS } from "@/reports/published";

const count = new Intl.NumberFormat("en-US");

const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

/**
 * The monthly jobs editions, oldest first, and the month after the newest:
 * read from the published list, so the folder never says October is next
 * once October is out.
 */
function monthlyEditions() {
  const editions = PUBLISHED_REPORTS.filter((report) =>
    report.path.startsWith("/reports/buffalo-jobs-"),
  )
    .map((report) => {
      const match = /-(\w+)-(\d{4})$/u.exec(report.path);
      const month = MONTHS.findIndex(
        (name) => name.toLowerCase() === match?.[1],
      );
      return {
        index: month + 12 * Number(match?.[2] ?? 0),
        month: `${MONTHS[month] ?? ""} ${match?.[2] ?? ""}`,
        published: new Date(
          `${report.publishedOn}T12:00:00Z`,
        ).toLocaleDateString("en-US", {
          month: "short",
          day: "numeric",
          timeZone: "UTC",
        }),
      };
    })
    .filter((edition) => edition.index > 0)
    .sort((left, right) => left.index - right.index);
  const last = editions.at(-1)?.index ?? 0;
  const next = `${MONTHS[(last + 1) % 12] ?? ""} ${Math.floor((last + 1) / 12)}`;
  return { editions, next };
}

/** Every folder's words, filled with today's numbers and editions. */
export function buildSeasonPieces(live: BuildSeasonLive): Piece[] {
  const jobs = count.format(live.jobs);
  const { editions, next } = monthlyEditions();
  const out = editions
    .map((edition) => edition.month.split(" ")[0])
    .join(" and ");
  const pieces: Omit<Piece, "title">[] = [
    {
      id: "jobs",
      stage: BUILD_SEASON_PIECE_STAGES.jobs,
      stageLabel: "Live · growing",
      files: [
        { name: `${jobs} open jobs`, meta: "Updated every morning" },
        { name: "Posted pay", meta: "Quoted from the employer" },
        { name: "Spreadsheet + API", meta: "Free, no key" },
        { name: "25,000 jobs", meta: "Next" },
      ],
      line: `${jobs} open jobs from ${count.format(live.employers)} Western New York employers, checked every morning and free to use. Next: 25,000.`,
      link: { href: "/data/jobs", text: "Use the data" },
    },
    {
      id: "reports",
      stage: BUILD_SEASON_PIECE_STAGES.reports,
      stageLabel: "Every month",
      files: [
        ...editions.map((edition) => ({
          name: edition.month,
          meta: `Published ${edition.published}`,
        })),
        { name: next, meta: "Next" },
      ],
      line: `Who’s hiring in Western New York, for what, and at what pay. ${out} ${editions.length === 1 ? "is" : "are"} out; ${next} is next.`,
      link: { href: "/reports", text: "Read the reports" },
    },
    {
      id: "profile",
      stage: BUILD_SEASON_PIECE_STAGES.profile,
      stageLabel: "Open now",
      files: [
        {
          name: "What's live, what broke",
          meta: "Read from GitHub and your site",
        },
        { name: "One link to hand over", meta: "Every line sourced" },
        { name: "Your agents start from it", meta: "Claude, ChatGPT, Cursor" },
      ],
      line: "Your projects, kept true from GitHub and your site and private to you. Hand one over by link, and your own agents work from it.",
    },
    {
      id: "projects",
      stage: BUILD_SEASON_PIECE_STAGES.projects,
      stageLabel: "Later",
      files: [
        { name: "From WNY organizations", meta: "Real work" },
        { name: "Claimed with your work", meta: "Show what you built" },
        { name: "Signed off when done", meta: "So it counts" },
      ],
      line: "Real work from Western New York organizations, claimed with something you’ve already built.",
    },
    {
      id: "events",
      stage: BUILD_SEASON_PIECE_STAGES.events,
      stageLabel: "Later",
      files: [
        { name: "See who’s going", meta: "Before you go" },
        { name: "Check in", meta: "When you get there" },
        { name: "Keep what you made", meta: "On your project" },
      ],
      line: "See who’s going, check in when you get there, and keep what you made.",
    },
    {
      id: "home",
      stage: BUILD_SEASON_PIECE_STAGES.home,
      stageLabel: "Later",
      files: [
        { name: "Talk", meta: "With people building here" },
        { name: "Team up", meta: "Find who you need" },
        { name: "Ship", meta: "Together" },
      ],
      line: "One place for the people building in Buffalo to talk, team up and ship.",
    },
  ];
  return pieces.map((piece) => ({
    ...piece,
    title: BUILD_SEASON_PIECE_TITLES[piece.id],
  }));
}
