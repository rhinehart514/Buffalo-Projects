import { URL } from "node:url";
import { callPublicTool, listPublicTools } from "../../lib/publicMcp.mjs";

/**
 * Resource questions (accelerators, grants, funding, programs) parsed locally
 * into the kinds and stage of the reviewed opportunity catalog. Only those
 * typed values reach the public read-only `search_opportunities` tool.
 *
 * Today the reviewed catalog ships in the separate buffalo-projects-tools
 * package and the public server does not list `search_opportunities`, so
 * `searchResources` reports `available: false` rather than inventing entries.
 */

export const RESOURCE_HELP =
  "Try “accelerators for an early-stage startup”, “grants for a small business” or “where can I get mentoring?”.";

export const RESOURCE_FALLBACK = "https://buffaloprojects.com/start";

const KINDS = [
  [/\b(?:accelerators?|incubators?|cohorts?)\b/, "accelerator"],
  [
    /\b(?:funding|capital|investors?|investment|loans?|vc|venture capital|financing|raise|raising)\b/,
    "capital",
  ],
  [/\b(?:grants?)\b/, "grant"],
  [/\b(?:permits?|licen[cs]es?|licensing)\b/, "permit"],
  [
    /\b(?:procurement|government contracts?|city contracts?|bids?|rfps?|vendor)\b/,
    "procurement",
  ],
  [
    /\b(?:mentor(?:s|ing|ship)?|advice|advisors?|technical assistance|sbdc|business help|coaching)\b/,
    "technical-assistance",
  ],
  [/\b(?:resources?|programs?|directory|support)\b/, "resource-directory"],
];
const STAGES = [
  [/\b(?:an? idea|idea stage|just an idea|pre-?seed)\b/, "idea"],
  [/\b(?:prototype|mvp)\b/, "prototype"],
  [/\b(?:early[- ]stage|early revenue|first customers)\b/, "early-revenue"],
  [/\b(?:growing|scaling|growth)\b/, "growing"],
  [/\b(?:established|existing business)\b/, "established"],
];

export function interpretResourceRequest(text) {
  const clean = String(text)
    .replace(/<@[^>]+>/g, " ")
    .toLowerCase();
  const kinds = [];
  for (const [pattern, kind] of KINDS)
    if (pattern.test(clean) && !kinds.includes(kind)) kinds.push(kind);
  const stage = STAGES.find(([pattern]) => pattern.test(clean))?.[1];
  if (!kinds.length) return { help: RESOURCE_HELP };
  // Directory is the catch-all; drop it when something specific was named.
  const specific = kinds.filter((kind) => kind !== "resource-directory");
  const criteria = { kinds: specific.length ? specific : kinds, limit: 5 };
  if (stage) criteria.stage = stage;
  return { criteria };
}

const https = (value) => {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password
      ? url.href
      : null;
  } catch {
    return null;
  }
};

/** A description built from the typed criteria, never from the message. */
const describe = (criteria) =>
  `A Buffalo venture${criteria.stage ? ` at the ${criteria.stage} stage` : ""} looking for ${criteria.kinds.join(", ")}`;

export async function readOpportunities(criteria, { fetcher } = {}) {
  const tools = await listPublicTools({ fetcher });
  if (!tools.includes("search_opportunities"))
    return { rows: [], meta: { available: false } };
  const data = await callPublicTool(
    "search_opportunities",
    {
      description: describe(criteria),
      kinds: criteria.kinds,
      stage: criteria.stage || undefined,
      limit: criteria.limit || 5,
    },
    { fetcher },
  );
  const list = data.results || data.matches || data.opportunities;
  if (!Array.isArray(list))
    throw new Error("Buffalo Projects opportunities response changed");
  const rows = [];
  for (const item of list) {
    const entry = item.opportunity || item;
    const url = https(entry.officialUrl);
    if (!entry.name || !url) continue;
    rows.push({
      id: entry.id || null,
      name: entry.name,
      provider: entry.provider || null,
      summary: entry.summary || null,
      url,
      reviewedAt: entry.reviewedAt || null,
      status: entry.availability?.status || null,
      deadline: entry.availability?.deadline || null,
    });
  }
  return { rows, meta: { available: true } };
}

export async function searchResources(criteria, { cache, fetcher } = {}) {
  const key = "opportunities-v1:" + JSON.stringify(criteria);
  const load = () => readOpportunities(criteria, { fetcher });
  const value = cache
    ? await cache.get(key, load)
    : { ...(await load()), at: Date.now() };
  return {
    criteria,
    available: value.meta?.available !== false,
    matches: value.rows,
    notes: value.stale
      ? [
          `Using cached starting points checked ${new Date(value.at).toISOString()}.`,
        ]
      : [],
  };
}
