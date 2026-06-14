#!/usr/bin/env node

/**
 * Transform the hand-curated opportunity corpus CSV into a committed, typed
 * module — the supply side of the routing record (events have their own
 * generator; this is the grants/programs/fellowships counterpart).
 *
 * Source:  gtm/buffalo-opportunities.csv  (header row + ~31 data rows)
 * Output:  apps/web/src/data/buffalo-opportunities.ts
 *
 * Run from repo root:
 *   node apps/web/scripts/generate-opportunities-data.mjs
 *
 * The page never reads the CSV at runtime (Vercel file-tracing is unreliable
 * for files outside the app). This generator is the only CSV reader.
 *
 * Internal-only columns (notes) are DROPPED here and must not reach the page.
 * Every listing is hand-verified; the `status` field carries verification
 * state truthfully (rolling / open-2026 / deadline-passed-2026 / unverified /
 * final-cycle-2026 / closed-verify) so nothing false ever surfaces as "open".
 */

import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const appRoot = join(dirname(__filename), "..");
const repoRoot = join(appRoot, "..", "..");

const CSV_PATH = join(repoRoot, "gtm", "buffalo-opportunities.csv");
const OUT_PATH = join(appRoot, "src", "data", "buffalo-opportunities.ts");

/**
 * Real CSV parser: handles quoted fields containing commas and escaped
 * double-quotes ("" inside a quoted field). Returns an array of rows,
 * each row an array of cell strings. (Identical to the events generator.)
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
  if (field.length > 0 || row.length > 0) {
    pushRow();
  }
  return rows;
}

function deriveDeadline(deadlineOrCadence) {
  const match = /(\d{4})-(\d{2})-(\d{2})/.exec(deadlineOrCadence ?? "");
  return match ? `${match[1]}-${match[2]}-${match[3]}` : null;
}

/**
 * Parse the optional `last_verified` cell. Must be a clean ISO 'YYYY-MM-DD' or
 * empty; anything else is a corpus error (we never silently coerce a malformed
 * verification date into a real-looking one). Empty -> null.
 */
function parseLastVerified(raw, id) {
  const v = (raw ?? "").trim();
  if (v === "") {
    return null;
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) {
    throw new Error(
      `Row ${id} has a malformed last_verified (expected YYYY-MM-DD): "${v}"`,
    );
  }
  return v;
}

function deriveIsRolling(deadlineOrCadence, status) {
  return /rolling|always-on|ongoing|recurring/i.test(
    `${deadlineOrCadence ?? ""} ${status ?? ""}`,
  );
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
  name: col("name"),
  type: col("type"),
  host: col("host"),
  description: col("description"),
  award: col("award"),
  deadlineOrCadence: col("deadline_or_cadence"),
  eligibility: col("eligibility"),
  geography: col("geography"),
  stage: col("stage"),
  skillTags: col("skill_tags"),
  status: col("status"),
  priority: col("priority"),
  sourceUrl: col("source_url"),
  lastVerified: col("last_verified"),
};

const VALID_TYPES = new Set([
  "grant",
  "fellowship",
  "accelerator",
  "program",
  "competition",
  "hackathon",
  "venture-fund",
  "resource",
]);

const VALID_GEOGRAPHIES = new Set(["wny-local", "ny-state", "national"]);
const VALID_STAGES = new Set(["student", "early-founder", "any"]);
const VALID_PRIORITIES = new Set(["P0", "P1", "P2", "P3"]);

const opportunities = dataRows.map((cells) => {
  const get = (idx) => (cells[idx] ?? "").trim();
  const id = get(IDX.id);

  const type = get(IDX.type);
  if (!VALID_TYPES.has(type)) {
    throw new Error(`Row ${id} has unknown type: "${type}"`);
  }
  const geography = get(IDX.geography);
  if (!VALID_GEOGRAPHIES.has(geography)) {
    throw new Error(`Row ${id} has unknown geography: "${geography}"`);
  }
  const stage = get(IDX.stage);
  if (!VALID_STAGES.has(stage)) {
    throw new Error(`Row ${id} has unknown stage: "${stage}"`);
  }
  const priorityRaw = get(IDX.priority);
  const priority = VALID_PRIORITIES.has(priorityRaw) ? priorityRaw : "P3";

  const deadlineOrCadence = get(IDX.deadlineOrCadence);
  const status = get(IDX.status);
  const skillTags = get(IDX.skillTags)
    .split(";")
    .map((t) => t.trim())
    .filter(Boolean);

  return {
    id,
    name: get(IDX.name),
    type,
    host: get(IDX.host),
    description: get(IDX.description),
    award: get(IDX.award),
    deadlineOrCadence,
    eligibility: get(IDX.eligibility),
    geography,
    stage,
    skillTags,
    status,
    priority,
    sourceUrl: get(IDX.sourceUrl),
    lastVerified: parseLastVerified(get(IDX.lastVerified), id),
    deadline: deriveDeadline(deadlineOrCadence),
    isRolling: deriveIsRolling(deadlineOrCadence, status),
  };
});

// --- emit -------------------------------------------------------------------

const lit = (v) => JSON.stringify(v);

const opportunityLines = opportunities
  .map((o) => {
    return `  {
    id: ${lit(o.id)},
    name: ${lit(o.name)},
    type: ${lit(o.type)},
    host: ${lit(o.host)},
    description: ${lit(o.description)},
    award: ${lit(o.award)},
    deadlineOrCadence: ${lit(o.deadlineOrCadence)},
    eligibility: ${lit(o.eligibility)},
    geography: ${lit(o.geography)},
    stage: ${lit(o.stage)},
    skillTags: ${lit(o.skillTags)},
    status: ${lit(o.status)},
    priority: ${lit(o.priority)},
    sourceUrl: ${lit(o.sourceUrl)},
    lastVerified: ${o.lastVerified === null ? "null" : lit(o.lastVerified)},
    deadline: ${o.deadline === null ? "null" : lit(o.deadline)},
    isRolling: ${o.isRolling ? "true" : "false"},
  },`;
  })
  .join("\n");

const fileBody = `// AUTO-GENERATED by apps/web/scripts/generate-opportunities-data.mjs — do not edit by hand.
// Source: gtm/buffalo-opportunities.csv. Regenerate with:
//   node apps/web/scripts/generate-opportunities-data.mjs
//
// This module is the single source of truth for the hand-seeded opportunity
// corpus — the supply side of the routing record (grants, programs,
// fellowships, accelerators, competitions). Events live in buffalo-events.ts.
//
// Every listing is hand-verified against a real source URL. The \`status\`
// field carries verification state truthfully so a passed/closed/unverified
// listing never surfaces as open. The internal CSV \`notes\` column is not
// included here.

export type OpportunityType =
  | "grant"
  | "fellowship"
  | "accelerator"
  | "program"
  | "competition"
  | "hackathon"
  | "venture-fund"
  | "resource";

/** Where the opportunity is anchored, widest moat first. */
export type Geography = "wny-local" | "ny-state" | "national";

/** Coarse builder stage the opportunity fits — a matching axis. */
export type Stage = "student" | "early-founder" | "any";

export type Priority = "P0" | "P1" | "P2" | "P3";

export interface Opportunity {
  /** Stable slug id from the corpus. */
  id: string;
  /** Display name. */
  name: string;
  /** Kind of opportunity. */
  type: OpportunityType;
  /** Organizing entity. */
  host: string;
  /** One line: what the builder actually gets. */
  description: string;
  /** What you get — money, mentorship, space, credits — displayed verbatim. */
  award: string;
  /** Original deadline/cadence text — ALWAYS displayed verbatim. */
  deadlineOrCadence: string;
  /** Who qualifies. */
  eligibility: string;
  /** Geographic anchoring (matching + ranking axis). */
  geography: Geography;
  /** Builder stage fit (matching axis). */
  stage: Stage;
  /** Domain/skill tags for matching against a builder's record. */
  skillTags: string[];
  /**
   * Verification state, surfaced so nothing false reads as open:
   * rolling | open-2026 | deadline-passed-2026 | unverified |
   * final-cycle-2026 | closed-verify | next-deadline-* | rolling-verify ...
   */
  status: string;
  /** Internal confidence/value for a Buffalo college/early builder. */
  priority: Priority;
  sourceUrl: string;
  /**
   * ISO date ('YYYY-MM-DD') the listing was last hand-verified open, or null
   * when never verified. A visible trust signal ("verified open as of DATE");
   * never invented — blank in the CSV stays null.
   */
  lastVerified: string | null;
  /**
   * First leading ISO date found in deadlineOrCadence ('YYYY-MM-DD') or null.
   * For sorting/bucketing ONLY — never displayed in place of deadlineOrCadence.
   */
  deadline: string | null;
  /** True when the opportunity reads as rolling / always-open. */
  isRolling: boolean;
}

export const OPPORTUNITIES: Opportunity[] = [
${opportunityLines}
];

// ── Pluggable supply ───────────────────────────────────────────────────────
//
// The matcher and the routing inbox should not import the raw OPPORTUNITIES
// array directly — they go through an OpportunitySource so the supply can be
// swapped (curated corpus today, live ingestion later) without touching match
// logic. Async by contract so a future network/DB source drops in unchanged.

export interface OpportunitySource {
  /** Stable identifier for logging / provenance. */
  readonly id: string;
  /** Return the current opportunity supply. May be empty; must never throw on
   *  the happy path so a sparse/unavailable source degrades to []. */
  getOpportunities(): Promise<Opportunity[]>;
}

/**
 * The default working source: the hand-verified curated corpus above. Every
 * listing here is real and source-checked — this is the only supply that ships
 * today.
 */
export const CuratedOpportunitySource: OpportunitySource = {
  id: "curated",
  getOpportunities() {
    return Promise.resolve(OPPORTUNITIES);
  },
};

/**
 * Seam for a FUTURE live ingestion source. Real sources plug in here once
 * wired — e.g. Luma event pages, Devpost hackathon galleries, public grant /
 * fellowship application pages — each normalized into the \`Opportunity\` shape
 * above with a truthful \`status\` and a real \`sourceUrl\`.
 *
 * It is INTENTIONALLY empty. We do not fabricate opportunities to fill it: an
 * unwired live source returns [] (so callers degrade cleanly) rather than
 * inventing supply. Flip \`getOpportunities\` to a real fetch when ingestion is
 * built; until then it contributes nothing.
 */
export const LiveOpportunitySource: OpportunitySource = {
  id: "live-unwired",
  getOpportunities() {
    // Not yet wired. No live ingestion exists, so there is nothing real to
    // return — and we never invent listings. Returns [] by design.
    return Promise.resolve([]);
  },
};

/**
 * The supply the app uses today. Compose multiple sources here once the live
 * source is wired (e.g. concat curated + live, dedupe by id). For now it is the
 * curated corpus alone.
 */
export const defaultOpportunitySource: OpportunitySource =
  CuratedOpportunitySource;
`;

mkdirSync(dirname(OUT_PATH), { recursive: true });
writeFileSync(OUT_PATH, fileBody, "utf8");

const byGeo = opportunities.reduce((acc, o) => {
  acc[o.geography] = (acc[o.geography] ?? 0) + 1;
  return acc;
}, {});

console.log(
  `Wrote ${OUT_PATH}\n  opportunities: ${opportunities.length}\n  by geography: ${JSON.stringify(byGeo)}`,
);
