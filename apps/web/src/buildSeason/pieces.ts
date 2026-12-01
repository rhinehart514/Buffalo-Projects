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
  profile: "Your record",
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
