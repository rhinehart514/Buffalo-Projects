import { GENERATED_RAMPS } from "./generated/colors";

/**
 * Build Season palette: the colors the /vision page shaders draw with.
 * The logo blue is the rocket tile's #2196F3, not the UI accent.
 */
export const BUILD_SEASON_COLORS = {
  night: GENERATED_RAMPS.buildSeason.night.toUpperCase(),
  paper: GENERATED_RAMPS.buildSeason.paper.toUpperCase(),
  ink: GENERATED_RAMPS.buildSeason.ink.toUpperCase(),
  logoBlue: GENERATED_RAMPS.buildSeason.logoBlue.toUpperCase(),
  trailBlue: GENERATED_RAMPS.blue[500].toUpperCase(),
  idleRocket: GENERATED_RAMPS.buildSeason.idleRocket.toUpperCase(),
  faint: GENERATED_RAMPS.buildSeason.faint.toUpperCase(),
} as const;

/**
 * Recipes for the glass folders' generated art: a liquid field folded
 * through these colours. `streak` pulls it into a long exposure; `marble`
 * folds it. `lake` is the logo blue; `ember` matches the film's burn.
 */
export const BUILD_SEASON_FOLDER_ART = {
  lake: {
    style: "streak",
    colors: [
      "#06090F",
      "#0B2340",
      GENERATED_RAMPS.blue[800].toUpperCase(),
      GENERATED_RAMPS.buildSeason.logoBlue.toUpperCase(),
      GENERATED_RAMPS.blue[500].toUpperCase(),
      "#C9E3FB",
      GENERATED_RAMPS.buildSeason.paper.toUpperCase(),
    ],
    scale: 0.7,
    warp: 1.5,
    angle: -0.55,
    gloss: 0.3,
    veins: 0,
  },
  // a long exposure: blush, oxblood and steel pulled across the frame
  aurora: {
    style: "streak",
    colors: [
      "#f4efe9",
      "#e9c2b8",
      "#c2433f",
      "#2a1e2a",
      "#22395e",
      "#6f97c2",
      "#e5edf4",
    ],
    scale: 0.7,
    warp: 1.4,
    angle: -0.62,
    gloss: 0.18,
    veins: 0,
  },
  // red ink folding through teal-black water
  ember: {
    style: "marble",
    colors: [
      "#07090c",
      "#16252c",
      "#3d5f68",
      "#1a1416",
      "#a3201a",
      "#ef4a2b",
      "#ff8a5c",
    ],
    scale: 0.62,
    warp: 3.2,
    angle: -0.5,
    gloss: 0.55,
    veins: 0.6,
  },
  // plum and rust, swirled
  dusk: {
    style: "marble",
    colors: [
      "#120c18",
      "#3e2850",
      "#8f6c9c",
      "#2b1a24",
      "#b3502f",
      "#eab08a",
      "#fbe7d2",
    ],
    scale: 0.75,
    warp: 3.6,
    angle: 0.8,
    gloss: 0.5,
    veins: 0.5,
  },
  // cold, pale, nearly white
  glacier: {
    style: "streak",
    colors: [
      "#f7f8fa",
      "#d9e2ea",
      "#9fb4c7",
      "#e8edf2",
      "#bccbd8",
      GENERATED_RAMPS.neutral[1000],
    ],
    scale: 0.7,
    warp: 1.6,
    angle: 0.35,
    gloss: 0.25,
    veins: 0,
  },
  // moss and brass
  verdant: {
    style: "marble",
    colors: [
      "#070b08",
      "#173024",
      "#4f7a5a",
      "#141812",
      "#a7843a",
      "#e9cf87",
      "#fbf3d6",
    ],
    scale: 0.7,
    warp: 3.4,
    angle: 2.1,
    gloss: 0.5,
    veins: 0.5,
  },
} as const satisfies Record<
  string,
  {
    style: "marble" | "streak";
    colors: readonly string[];
    scale?: number;
    warp?: number;
    angle?: number;
    gloss?: number;
    veins?: number;
  }
>;
