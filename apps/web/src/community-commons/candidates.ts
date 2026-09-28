import { normalize } from "./search";
import type { IndexedPerson } from "./types";
const STOP_WORDS = new Set(
  "a an and are as at be been can could do find for from has have how i in is it me of on or people person please show some someone that the their them these they this to us want we were who with would".split(
    " ",
  ),
);
export const CANDIDATE_LIMIT = 40;
export function retrieveCandidates(
  index: IndexedPerson[],
  query: string,
  collector: string,
) {
  const terms = [
    ...new Set(normalize(query).match(/[\p{L}\p{N}+#.-]+/gu) ?? []),
  ].filter((term) => term.length > 1 && !STOP_WORDS.has(term));
  if (!terms.length) {
    return { candidates: [], total: 0 };
  }
  const pool = index.filter(
    (person) => !collector || person.collector === collector,
  );
  const counts = terms.map(() => 0);
  const matches = pool.flatMap((person) => {
    const fields = Object.entries(person.searchFields).map(
      ([field, value]) => ({ field, value: normalize(value) }),
    );
    const hits = terms.map((term, i) => {
      const matched = fields
        .filter(({ value }) => value.includes(term))
        .map(({ field }) => field);
      if (matched.length) {
        counts[i]!++;
      }
      return matched;
    });
    return hits.some((hit) => hit.length) ? [{ person, hits }] : [];
  });
  // Rare expertise/name terms carry more weight than ubiquitous geography words.
  const ranked = matches
    .map(({ person, hits }) => ({
      person,
      matchedFields: [...new Set(hits.flat())],
      weight: hits.reduce(
        (sum, fields, i) =>
          sum +
          (fields.length
            ? Math.log(1 + pool.length / (1 + counts[i]!)) *
              (fields.includes("name")
                ? 3
                : fields.includes("expertise")
                  ? 2
                  : 1)
            : 0),
        0,
      ),
    }))
    .sort(
      (a, b) => b.weight - a.weight || a.person.id.localeCompare(b.person.id),
    );
  return { candidates: ranked.slice(0, CANDIDATE_LIMIT), total: ranked.length };
}
export type Candidate = ReturnType<
  typeof retrieveCandidates
>["candidates"][number];
