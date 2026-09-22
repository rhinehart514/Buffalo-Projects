import type { DiscoveryInput, IntelligenceRecord } from "./contracts";

import { calendarDay } from "@/building/calendar";

const stopWords = new Set(
  "a an the i me my we us our to of in on for and or is it with at from want looking find something help buffalo local trying would like can get into this that make happen".split(
    " ",
  ),
);
// Retrieval expansion, not evidence of a skill, qualification, or relationship.
const groups = [
  ["cad", "design", "enclosure", "solidworks"],
  ["robotics", "robot", "automation", "embedded", "controls"],
  ["fabrication", "manufacturing", "machining", "cnc"],
  ["learn", "workshop", "class", "training"],
  ["collaborate", "collaborator", "contribute", "volunteer"],
];
export function words(text: string): string[] {
  return [
    ...new Set(
      text
        .toLocaleLowerCase("en-US")
        .normalize("NFKC")
        .match(/[\p{L}\p{N}][\p{L}\p{N}+#.-]*/gu) ?? [],
    ),
  ].filter((word) => !stopWords.has(word) && word.length > 1);
}
function kmBetween(
  a: { latitude: number; longitude: number },
  b: { latitude: number; longitude: number },
): number {
  const rad = Math.PI / 180;
  const delta =
    Math.sin(((b.latitude - a.latitude) * rad) / 2) ** 2 +
    Math.cos(a.latitude * rad) *
      Math.cos(b.latitude * rad) *
      Math.sin(((b.longitude - a.longitude) * rad) / 2) ** 2;
  return 6371 * 2 * Math.asin(Math.sqrt(Math.min(1, delta)));
}
export function eligible(
  record: IntelligenceRecord,
  input: DiscoveryInput,
  now: Date,
): boolean {
  const day = calendarDay(now);
  if (record.expiresOn && record.expiresOn < day) {
    return false;
  }
  if (record.kind === "event" && (!record.startsOn || record.startsOn < day)) {
    return false;
  }
  const criteria = input.criteria;
  if (criteria.kinds && !criteria.kinds.includes(record.kind)) {
    return false;
  }
  if (
    criteria.excludedOrganizations.some(
      (organization) =>
        organization.toLocaleLowerCase() ===
        record.organization?.toLocaleLowerCase(),
    )
  ) {
    return false;
  }
  if (
    criteria.location &&
    !record.location
      ?.toLocaleLowerCase()
      .includes(criteria.location.toLocaleLowerCase())
  ) {
    return false;
  }
  if (
    criteria.dates &&
    (!record.startsOn ||
      record.startsOn < criteria.dates.from ||
      record.startsOn > criteria.dates.to)
  ) {
    return false;
  }
  if (
    criteria.within &&
    (!record.coordinates ||
      kmBetween(criteria.within, record.coordinates) > criteria.within.km)
  ) {
    return false;
  }
  return true;
}
export interface Candidate {
  readonly record: IntelligenceRecord;
  readonly score: number;
  readonly terms: readonly string[];
  readonly expanded: readonly string[];
}
export function retrieve(
  records: readonly IntelligenceRecord[],
  input: DiscoveryInput,
  now: Date,
  maxCandidates = 48,
) {
  const queryWords = words(input.request);
  const expanded = new Set(
    groups
      .filter((group) => group.some((word) => queryWords.includes(word)))
      .flat(),
  );
  const seen = new Set<string>();
  let eligibleCount = 0;
  const candidates: Candidate[] = [];
  for (const record of records) {
    if (seen.has(record.id) || !eligible(record, input, now)) {
      continue;
    }
    seen.add(record.id);
    eligibleCount++;
    const title = new Set(words(record.title));
    const content = new Set(
      words(
        `${record.title} ${record.summary} ${record.organization ?? ""} ${record.kind}`,
      ),
    );
    const terms = queryWords.filter((word) => content.has(word));
    const related = [...expanded].filter(
      (word) => !queryWords.includes(word) && content.has(word),
    );
    if (terms.length === 0 && related.length === 0) {
      continue;
    }
    const score =
      terms.reduce((total, word) => total + (title.has(word) ? 3 : 1), 0) +
      Math.min(related.length * 0.3, 1.5);
    candidates.push({ record, score, terms, expanded: related });
  }
  candidates.sort(
    (a, b) => b.score - a.score || a.record.id.localeCompare(b.record.id),
  );
  return {
    candidates: candidates.slice(0, Math.min(80, Math.max(1, maxCandidates))),
    eligibleCount,
  };
}
