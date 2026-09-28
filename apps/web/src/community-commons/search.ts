import type { IndexedPerson, Manifest, SearchResult } from "./types";
export const normalize = (value: string) =>
  value.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase();
export function searchPeople(
  index: IndexedPerson[],
  manifest: Manifest,
  query: string,
  collector: string,
  requestedPage: number,
): SearchResult {
  const q = normalize(query.trim());
  const words = q.split(/\s+/).filter(Boolean);
  const results = index
    .flatMap((person) => {
      if (collector && person.collector !== collector) {
        return [];
      }
      const fields = Object.entries(person.searchFields).map(
        ([key, value]) => [key, normalize(value)] as const,
      );
      if (
        !words.every((word) => fields.some(([, value]) => value.includes(word)))
      ) {
        return [];
      }
      const matchedFields = words.length
        ? fields
            .filter(([, value]) => words.some((word) => value.includes(word)))
            .map(([key]) => key)
        : [];
      const name = normalize(person.name);
      const score = !q
        ? 0
        : name === q
          ? 3
          : name.startsWith(q)
            ? 2
            : name.includes(q)
              ? 1
              : 0;
      return [{ person, matchedFields, score }];
    })
    .sort(
      (a, b) =>
        b.score - a.score ||
        a.person.name.localeCompare(b.person.name) ||
        a.person.id.localeCompare(b.person.id),
    );
  const pageSize = 30;
  const page = Math.min(
    Math.max(1, requestedPage),
    Math.max(1, Math.ceil(results.length / pageSize)),
  );
  return {
    people: results
      .slice((page - 1) * pageSize, page * pageSize)
      .map(({ person, matchedFields }) => {
        const { searchFields: _searchFields, ...summary } = person;
        return { ...summary, matchedFields };
      }),
    total: results.length,
    page,
    pageSize,
    snapshot: {
      version: manifest.version,
      createdAt: manifest.createdAt,
      counts: manifest.counts,
      collectors: manifest.collectors,
    },
  };
}
