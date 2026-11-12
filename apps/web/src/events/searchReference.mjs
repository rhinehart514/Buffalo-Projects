import { EventSearchCriteriaSchema } from "./searchContract.ts";
import { interpret } from "./searchCriteria.mjs";
import { SourceCache } from "./searchCache.mjs";
import { readApproved } from "./wnyPulse/read.mjs";

const cache = new SourceCache();
const REFERENCE_MODIFIER =
  /\b(?:(?:this|next)\s+(?:week|weekend|monday|tuesday|wednesday|thursday|friday|saturday|sunday)|today|tomorrow|only\s+(?:free|paid)|in-person|online|\d{4}-\d{2}-\d{2})\b/i;
const referencePattern =
  /\b(?:similar\s+to|(?:more|events?|stuff|things|anything|something)\s+like)\s+(.+)/i;
export const hasReferenceRequest = (text) =>
  referencePattern.test(String(text));
/** The words after "similar to" / "more like", without trailing date or filter phrases. */
export function referencePhrase(text) {
  const match = referencePattern.exec(String(text));
  if (!match) return null;
  const modifier = match[1].search(REFERENCE_MODIFIER);
  return (modifier < 0 ? match[1] : match[1].slice(0, modifier))
    .replace(/[?.!,]+$/g, "")
    .trim();
}
const words = (value) =>
  String(value)
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((word) => word && !["buffalo", "wny", "the", "and"].includes(word));

// Damerau edit distance handles adjacent transpositions such as open/oepn locally.
function distance(a, b) {
  const table = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 1; j <= b.length; j++) table[0][j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++) {
      table[i][j] = Math.min(
        table[i - 1][j] + 1,
        table[i][j - 1] + 1,
        table[i - 1][j - 1] + Number(a[i - 1] !== b[j - 1]),
      );
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1])
        table[i][j] = Math.min(table[i][j], table[i - 2][j - 2] + 1);
    }
  return table[a.length][b.length];
}
export function resolvePublicReference(phrase, rows) {
  const query = words(phrase);
  if (!query.length || query.length > 12 || phrase.length > 120) return null;
  const candidates = rows
    .filter((row) => row.status === "approved")
    .map((row) => {
      const title = words(row.title);
      const scores = query.map((word) =>
        Math.max(
          0,
          ...title.map((term) => {
            if (word === term) return 1;
            return Math.min(word.length, term.length) >= 4 &&
              Math.abs(word.length - term.length) <= 1 &&
              distance(word, term) === 1
              ? 0.85
              : 0;
          }),
        ),
      );
      return {
        row,
        score: scores.reduce((sum, score) => sum + score, 0) / query.length,
        complete: scores.every((score) => score > 0),
      };
    })
    .filter((candidate) => candidate.complete && candidate.score >= 0.8)
    .sort((a, b) => b.score - a.score);
  if (
    !candidates.length ||
    (candidates[1] && candidates[0].score - candidates[1].score < 0.1)
  )
    return null;
  return candidates[0].row;
}

/**
 * The one approved event whose title the message names, matching every
 * distinctive title word (typos within one edit). Ties between different
 * titles are refused rather than guessed.
 */
export function findPublicReference(text, rows) {
  const said = words(text);
  if (!said.length || said.length > 200) return null;
  const candidates = rows
    .filter((row) => row.status === "approved")
    .map((row) => {
      const title = words(row.title);
      const hits = title.filter((term) =>
        said.some(
          (word) =>
            word === term ||
            (Math.min(word.length, term.length) >= 4 &&
              Math.abs(word.length - term.length) <= 1 &&
              distance(word, term) === 1),
        ),
      ).length;
      return { row, title: title.join(" "), hits, size: title.length };
    })
    .filter((entry) => entry.size >= 2 && entry.hits === entry.size)
    .sort((a, b) => b.hits - a.hits);
  if (!candidates.length) return null;
  const best = candidates[0];
  if (
    candidates.some(
      (entry) => entry.hits === best.hits && entry.title !== best.title,
    )
  )
    return null;
  return best.row;
}

/** The public reference shape the criteria contract accepts. */
export function referenceCriteria(reference) {
  return {
    id: reference.id,
    sourceId: "wny-pulse",
    title: reference.title.slice(0, 250),
    organizer: reference.organizer_name?.slice(0, 150) || null,
    description: reference.description?.slice(0, 600) || null,
    tags: (reference.tags || [])
      .slice(0, 10)
      .map((tag) => String(tag).slice(0, 80)),
  };
}

/** The local topic a referenced event implies when the request named none. */
export function referenceTopic(reference) {
  const named = [reference.title, ...reference.tags].join(" ");
  if (/\b(networking|coffee|meetup)\b/i.test(named)) return "networking";
  if (/\b(tech|technology|coding|software)\b/i.test(named)) return "tech";
  if (/\b(startup|founder)\b/i.test(named)) return "startup";
  return "all";
}

/** Resolve only to an approved public event; raw reference wording never leaves this module. */
export async function resolveEventRequest(
  text,
  now = new Date(),
  previous,
  options = {},
) {
  const clean = String(text)
    .replace(/<@[^>]+>/g, "")
    .trim();
  const match = referencePattern.exec(clean);
  if (!match)
    return interpret(clean, now, previous, { followUp: options.followUp });
  const modifier = match[1].search(REFERENCE_MODIFIER);
  const phrase = referencePhrase(clean);
  const suffix = modifier < 0 ? "" : match[1].slice(modifier);
  const prefix = clean
    .slice(0, match.index)
    .replace(/\b(stuff|things|anything|something|that|is|are|other)\b/gi, " ");
  const base = interpret(`${prefix} events ${suffix}`, now, previous);
  if (!base.criteria) return base;
  let inventory;
  try {
    inventory = await (options.cache || cache).get(
      "pulse-v2",
      options.pulse || readApproved,
    );
  } catch {
    return {
      help: "I could not check the public event names. Please try again shortly or name a topic such as networking.",
    };
  }
  const reference = resolvePublicReference(phrase, inventory.rows);
  if (!reference)
    return {
      help: "I could not identify one public event with confidence. Please use its fuller event name or a topic such as networking.",
    };
  const criteria = {
    ...base.criteria,
    distinct: true,
    reference: referenceCriteria(reference),
  };
  if (criteria.topic === "all")
    criteria.topic = referenceTopic(criteria.reference);
  const validated = EventSearchCriteriaSchema.safeParse(criteria);
  return validated.success
    ? { criteria: validated.data }
    : {
        help: "The public event reference could not be validated. Please try another event name.",
      };
}
