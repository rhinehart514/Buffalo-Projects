#!/usr/bin/env node

/**
 * Transform the GTM event directory CSV into a committed, typed module.
 *
 * Source:  gtm/local-events-directory.csv  (header row + ~84 data rows)
 * Output:  apps/web/src/data/buffalo-events.ts
 *
 * Run from repo root:
 *   node apps/web/scripts/generate-events-data.mjs
 *
 * The page never reads the CSV at runtime (Vercel file-tracing is unreliable
 * for files outside the app). This generator is the only CSV reader.
 *
 * Internal-only columns (evidence_count, directory_value, directory_role,
 * next_harvest) are DROPPED here and must not reach the page. event_family is
 * kept so the UI can collapse instances into branded families.
 */

import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const appRoot = join(dirname(__filename), "..");
const repoRoot = join(appRoot, "..", "..");

const CSV_PATH = join(repoRoot, "gtm", "local-events-directory.csv");
const OUT_PATH = join(appRoot, "src", "data", "buffalo-events.ts");

/**
 * Real CSV parser: handles quoted fields containing commas and escaped
 * double-quotes ("" inside a quoted field). Returns an array of rows,
 * each row an array of cell strings.
 */
function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = "";
  let inQuotes = false;
  let i = 0;
  const n = text.length;

  const pushField = () => {
    row.push(field);
    field = "";
  };
  const pushRow = () => {
    pushField();
    rows.push(row);
    row = [];
  };

  while (i < n) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 2;
          continue;
        }
        inQuotes = false;
        i += 1;
        continue;
      }
      field += ch;
      i += 1;
      continue;
    }
    if (ch === '"') {
      inQuotes = true;
      i += 1;
      continue;
    }
    if (ch === ",") {
      pushField();
      i += 1;
      continue;
    }
    if (ch === "\r") {
      // swallow CR; CRLF handled by the LF branch
      i += 1;
      continue;
    }
    if (ch === "\n") {
      pushRow();
      i += 1;
      continue;
    }
    field += ch;
    i += 1;
  }
  // trailing field/row (no final newline)
  if (field.length > 0 || row.length > 0) {
    pushRow();
  }
  return rows;
}

function deriveStartDate(dateOrCadence) {
  const match = /(\d{4})-(\d{2})-(\d{2})/.exec(dateOrCadence ?? "");
  return match ? `${match[1]}-${match[2]}-${match[3]}` : null;
}

function deriveIsRecurring(status) {
  return /recurring|active|rolling|weekly|monthly/i.test(status ?? "");
}

// --- read + parse -----------------------------------------------------------

const raw = readFileSync(CSV_PATH, "utf8");
const allRows = parseCsv(raw).filter(
  (r) => r.length > 1 || (r.length === 1 && r[0].trim() !== ""),
);

const header = allRows[0].map((h) => h.trim());
const dataRows = allRows.slice(1);

const col = (name) => {
  const idx = header.indexOf(name);
  if (idx === -1) {
    throw new Error(`CSV missing expected column: ${name}`);
  }
  return idx;
};

const IDX = {
  id: col("id"),
  name: col("event_name"),
  eventFamily: col("event_family"),
  type: col("type"),
  ecosystemGroup: col("ecosystem_group"),
  status: col("status"),
  dateOrCadence: col("date_or_cadence"),
  host: col("host"),
  venue: col("venue_or_channel"),
  audience: col("audience"),
  priority: col("priority"),
  sourceUrl: col("source_url"),
};

const VALID_GROUPS = new Set([
  "project-producing",
  "student-founder-pipeline",
  "founder-build-room",
  "capital-investor-room",
  "incubator-support-infrastructure",
  "talent-hiring-surface",
  "technical-community-room",
  "recognition-story-surface",
  "main-street-business-builder",
]);

const VALID_PRIORITIES = new Set(["P0", "P1", "P2", "P3"]);

// Event families intentionally excluded from the published /events map.
// (Kept in the source CSV for research; just not surfaced on the asset.)
const EXCLUDED_FAMILIES = new Set(["UB CoLab", "Z80 Labs"]);

const rooms = dataRows
  .map((cells) => {
    const get = (idx) => (cells[idx] ?? "").trim();
    const ecosystemGroup = get(IDX.ecosystemGroup);
    if (!VALID_GROUPS.has(ecosystemGroup)) {
      throw new Error(
        `Row ${get(IDX.id)} has unknown ecosystem_group: "${ecosystemGroup}"`,
      );
    }
    const priorityRaw = get(IDX.priority);
    const priority = VALID_PRIORITIES.has(priorityRaw) ? priorityRaw : "P3";
    const dateOrCadence = get(IDX.dateOrCadence);
    return {
      id: get(IDX.id),
      name: get(IDX.name),
      eventFamily: get(IDX.eventFamily) || get(IDX.name),
      type: get(IDX.type),
      ecosystemGroup,
      status: get(IDX.status),
      dateOrCadence,
      host: get(IDX.host),
      venue: get(IDX.venue),
      audience: get(IDX.audience),
      priority,
      sourceUrl: get(IDX.sourceUrl),
      startDate: deriveStartDate(dateOrCadence),
      isRecurring: deriveIsRecurring(get(IDX.status)),
    };
  })
  .filter((r) => !EXCLUDED_FAMILIES.has(r.eventFamily));

// --- emit -------------------------------------------------------------------

const lit = (v) => JSON.stringify(v);

const roomLines = rooms
  .map((r) => {
    return `  {
    id: ${lit(r.id)},
    name: ${lit(r.name)},
    eventFamily: ${lit(r.eventFamily)},
    type: ${lit(r.type)},
    ecosystemGroup: ${lit(r.ecosystemGroup)},
    status: ${lit(r.status)},
    dateOrCadence: ${lit(r.dateOrCadence)},
    host: ${lit(r.host)},
    venue: ${lit(r.venue)},
    audience: ${lit(r.audience)},
    priority: ${lit(r.priority)},
    sourceUrl: ${lit(r.sourceUrl)},
    startDate: ${r.startDate === null ? "null" : lit(r.startDate)},
    isRecurring: ${r.isRecurring ? "true" : "false"},
  },`;
  })
  .join("\n");

const fileBody = `// AUTO-GENERATED by apps/web/scripts/generate-events-data.mjs — do not edit by hand.
// Source: gtm/local-events-directory.csv. Regenerate with:
//   node apps/web/scripts/generate-events-data.mjs
//
// This module is the single source of truth for the temporary /events GTM map.
// Internal-only CSV columns (evidence_count, directory_value, directory_role,
// next_harvest) are intentionally NOT included here.

export type EcosystemGroupId =
  | "project-producing"
  | "student-founder-pipeline"
  | "founder-build-room"
  | "capital-investor-room"
  | "incubator-support-infrastructure"
  | "talent-hiring-surface"
  | "technical-community-room"
  | "recognition-story-surface"
  | "main-street-business-builder";

export type Priority = "P0" | "P1" | "P2" | "P3";

export interface Room {
  /** Stable slug id from the directory. */
  id: string;
  /** Display name of the event / room (one instance). */
  name: string;
  /** Event family this instance belongs to (e.g. "UB Hacking"). */
  eventFamily: string;
  /** Free-text kind (hackathon, demo day, meetup, ...). */
  type: string;
  /** Which of the nine ecosystem groups this room belongs to. */
  ecosystemGroup: EcosystemGroupId;
  /** Raw status text from the directory. */
  status: string;
  /** Original cadence/date text — ALWAYS displayed verbatim on the page. */
  dateOrCadence: string;
  host: string;
  venue: string;
  audience: string;
  priority: Priority;
  sourceUrl: string;
  /**
   * First leading ISO date found in dateOrCadence ('YYYY-MM-DD') or null.
   * For sorting/bucketing ONLY — never displayed in place of dateOrCadence.
   */
  startDate: string | null;
  /** True when the room reads as an ongoing / recurring room. */
  isRecurring: boolean;
}

export interface EcosystemGroupMeta {
  id: EcosystemGroupId;
  /** Fixed display order (1-based). */
  order: number;
  label: string;
  /** One restrained categorical hue — a functional legend, not decoration. */
  hue: string;
  /** One line on why this room matters. */
  blurb: string;
}

/**
 * Brand blue — the energy accent. Mirrors BUFFALO_BRAND.status.success
 * (#2F73F0) so the data module stays the single palette source for this
 * route. Route/screen files must reference these constants, never raw hex.
 */
export const BRAND_BLUE = "#2F73F0";
export const SURFACE_INK = "#111111";

/**
 * Nine ecosystem groups in fixed order, each with one categorical hue and a
 * "why this room matters" blurb (adapted from the directory grouping table).
 * Hues are restrained, legible-on-dark, and used only on group section
 * markers and group badges.
 */
export const ECOSYSTEM_GROUPS: EcosystemGroupMeta[] = [
  {
    id: "project-producing",
    order: 1,
    label: "Project-producing rooms",
    hue: "#2F73F0",
    blurb:
      "Hackathons, demo days, build weekends, and game jams that leave behind inspectable projects, repos, and teams.",
  },
  {
    id: "student-founder-pipeline",
    order: 2,
    label: "Student founder pipeline",
    hue: "#7C5CFC",
    blurb:
      "The earliest signal of founder intent — student pitch nights, seed competitions, and bootcamps before companies get polished.",
  },
  {
    id: "founder-build-room",
    order: 3,
    label: "Founder build rooms",
    hue: "#15B8A6",
    blurb:
      "Where people are actively building right now: weekly coffees, build programs, and founder meetups with real MVP output.",
  },
  {
    id: "capital-investor-room",
    order: 4,
    label: "Capital / investor rooms",
    hue: "#E0A92E",
    blurb:
      "Rooms that identify fundable companies and the investors who back them — pitch forums, angel networks, and capital pathways.",
  },
  {
    id: "incubator-support-infrastructure",
    order: 5,
    label: "Incubator / support infrastructure",
    hue: "#3FA66A",
    blurb:
      "The durable pipes — incubators, coworking, and programs — that keep producing events, cohorts, and companies.",
  },
  {
    id: "talent-hiring-surface",
    order: 6,
    label: "Talent / hiring surfaces",
    hue: "#E2724E",
    blurb:
      "Where builders meet companies — career fairs, hiring posts, and talent hubs that show which companies are growing.",
  },
  {
    id: "technical-community-room",
    order: 7,
    label: "Technical community rooms",
    hue: "#4FA8D8",
    blurb:
      "Talks, demos, and meetups that surface skilled people who may not yet call themselves startup founders.",
  },
  {
    id: "recognition-story-surface",
    order: 8,
    label: "Recognition / story surfaces",
    hue: "#D86A9A",
    blurb:
      "Awards, recaps, and story campaigns that help reconstruct past and present proof when project data is sparse.",
  },
  {
    id: "main-street-business-builder",
    order: 9,
    label: "Main-street business builders",
    hue: "#A88B5C",
    blurb:
      "Small-business and operator rooms — strong local entrepreneurship signal beyond high-growth tech startups.",
  },
];

export const ECOSYSTEM_GROUP_BY_ID: Record<EcosystemGroupId, EcosystemGroupMeta> =
  Object.fromEntries(ECOSYSTEM_GROUPS.map((g) => [g.id, g])) as Record<
    EcosystemGroupId,
    EcosystemGroupMeta
  >;

export const ROOMS: Room[] = [
${roomLines}
];
`;

mkdirSync(dirname(OUT_PATH), { recursive: true });
writeFileSync(OUT_PATH, fileBody, "utf8");

console.log(
  `Wrote ${OUT_PATH}\n  rooms: ${rooms.length}\n  groups: ${VALID_GROUPS.size}`,
);
