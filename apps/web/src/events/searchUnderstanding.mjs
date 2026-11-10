import { readApproved } from "./wnyPulse/read.mjs";
import { SourceCache } from "./searchCache.mjs";
import {
  REQUEST_HELP,
  addDays,
  dateWindow,
  normalizeWording,
  localDay,
  requestedCount,
  validateCriteria,
} from "./searchCriteria.mjs";
import {
  findPublicReference,
  referenceCriteria,
  referencePhrase,
  referenceTopic,
  resolvePublicReference,
} from "./searchReference.mjs";

const cache = new SourceCache();

/**
 * Model-read request → code-validated criteria. `interpret` is the injected
 * typed reading (queries/eventSearchJudgment `interpretEventRequest` behind a
 * budget); dates, counts, the window, references and the schema stay in code.
 * Returns `{criteria, request}` or `{help}`; throws when the reading fails so
 * the caller can fall back to local parsing.
 */
export async function understandEventRequest(
  text,
  now = new Date(),
  previous,
  options,
) {
  const request = String(text)
    .replace(/<@[^>]+>/g, "")
    .replace(/[’]/g, "'")
    .trim();
  const clean = request.toLowerCase();
  if (!clean || /^(help|what can you do\??)$/.test(clean))
    return { help: REQUEST_HELP };
  if (request.length > 1000)
    return {
      help: "Please shorten the request to a topic, date, price, and online or in-person preference.",
    };
  const meaning = await options.interpret({
    request,
    previous: previous ?? null,
  });
  // When the model is unsure, the local rules decide: they refuse only what
  // would change the answer (distance, time of day, exclusions) and show
  // every other unused word back to the person.
  if (meaning.goal === "reject" || meaning.unsupported !== "reject")
    return { fallback: true };
  // A short reply in the same thread continues the last question even if the model hesitates.
  const base = meaning.followUp === "accept" || options.followUp ? previous : undefined;
  const window = dateWindow(normalizeWording(clean, now), now);
  if (window.help) return window;
  const count = requestedCount(normalizeWording(clean, now));
  if (count.help) return count;
  const today = localDay(now);
  const keep = (value, earlier) =>
    value === undefined || value === "unstated" ? earlier : value;
  const criteria = {
    topic: keep(meaning.topic, base?.topic) ?? "all",
    from: window.from ?? base?.from ?? today,
    to: window.to ?? base?.to ?? addDays(today, 6),
    admission:
      meaning.admission === "any"
        ? null
        : (keep(meaning.admission, base?.admission) ?? null),
    format:
      meaning.format === "any"
        ? null
        : (keep(meaning.format, base?.format) ?? null),
  };
  const purpose = keep(meaning.purpose, base?.purpose);
  if (purpose) criteria.purpose = purpose;
  const limit = count.limit ?? base?.limit;
  if (limit !== undefined) criteria.limit = limit;
  if (meaning.distinct === "accept" || base?.distinct) criteria.distinct = true;
  if (meaning.namesEvent !== "reject") {
    let rows;
    try {
      rows = (
        await (options.cache || cache).get(
          "pulse-v2",
          options.pulse || readApproved,
        )
      ).rows;
    } catch {
      return {
        help: "I could not check the public event names. Please try again shortly or name a topic such as networking.",
      };
    }
    const phrase = referencePhrase(request);
    const reference =
      findPublicReference(request, rows) ||
      (phrase ? resolvePublicReference(phrase, rows) : null);
    if (reference) {
      criteria.reference = referenceCriteria(reference);
      criteria.distinct = true;
      if (criteria.topic === "all")
        criteria.topic = referenceTopic(criteria.reference);
    } else if (meaning.namesEvent === "accept" && !base?.reference)
      return {
        help: "I could not identify one public event with confidence. Please use its fuller event name or a topic such as networking.",
      };
  }
  if (!criteria.reference && base?.reference)
    criteria.reference = base.reference;
  const validated = validateCriteria(criteria, now);
  return validated.criteria ? { ...validated, request } : validated;
}
