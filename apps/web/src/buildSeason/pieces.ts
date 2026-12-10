/**
 * What Build Season shows as folders: the pieces Buffalo Projects is building,
 * live, in testing or later. The ids are what a "notify me" sign-up stores, so
 * keep them stable once shipped.
 */
export const BUILD_SEASON_PIECE_IDS = [
  "jobs",
  "reports",
  "profile",
  "projects",
  "events",
  "home",
] as const;

export type BuildSeasonPieceId = (typeof BUILD_SEASON_PIECE_IDS)[number];

export type BuildSeasonStage = "live" | "testing" | "later";

/** When a "notify me" sign-up wants to hear: in testing, or live. */
export const BUILD_SEASON_NOTIFY_WHEN = ["testing", "live"] as const;
export type BuildSeasonNotifyWhen = (typeof BUILD_SEASON_NOTIFY_WHEN)[number];

/** Each piece's name, as the folder, the sheet and the email say it. */
export const BUILD_SEASON_PIECE_TITLES: Record<BuildSeasonPieceId, string> = {
  jobs: "Every WNY job",
  reports: "Monthly jobs report",
  profile: "Your projects",
  projects: "Real projects",
  events: "Events that count",
  home: "A home for builders",
};

/** Where each piece stands, as its folder and the agent tool say it. */
export const BUILD_SEASON_PIECE_STAGES: Record<
  BuildSeasonPieceId,
  BuildSeasonStage
> = {
  jobs: "live",
  reports: "live",
  profile: "testing",
  projects: "later",
  events: "later",
  home: "later",
};

/** Pieces where an organization, not just a person, can raise its hand. */
export const BUILD_SEASON_ORG_ASKS: Partial<
  Record<BuildSeasonPieceId, string>
> = {
  projects: "We have work",
  reports: "For my team",
};

/** Each folder's artwork: a recipe from the Build Season tokens and a seed. */
export const BUILD_SEASON_PIECE_ART = {
  jobs: { art: "lake", seed: 4 },
  reports: { art: "glacier", seed: 2 },
  profile: { art: "dusk", seed: 7 },
  projects: { art: "ember", seed: 5 },
  events: { art: "verdant", seed: 3 },
  home: { art: "aurora", seed: 6 },
} as const satisfies Record<BuildSeasonPieceId, { art: string; seed: number }>;

/** Baked art, made by `pnpm build-season:art`; the browser never paints it. */
export const buildSeasonArtPath = (
  piece: BuildSeasonPieceId,
  use: "folder" | "sheet" | "og",
) => `/build-season/folders/${piece}-${use}.${use === "og" ? "jpg" : "webp"}`;
