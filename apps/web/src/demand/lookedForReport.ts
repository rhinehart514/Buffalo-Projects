import type { LookedForReport } from "./contracts";
import { LOOKED_FOR_KINDS, OTHER_TERM } from "./lookedFor";
import type { SearchMissDay } from "./lookedForStore";
import { termLabel } from "./terms";

type TermRow = LookedForReport["terms"][number];

/** A listed term's name; `other` says why there is nothing to read. */
function nameOf(kind: LookedForReport["kind"], id: string): string | null {
  return id === OTHER_TERM
    ? "Something not on our list (words not kept)"
    : termLabel(kind, id);
}

/**
 * "Looked for, not found": the days' counts added up per kind, with each
 * listed term by how many searches for it found nothing or one or two
 * results. Counts searches, never people: one person can search many times.
 */
export function aggregateLookedFor(
  days: readonly SearchMissDay[],
): LookedForReport[] {
  return LOOKED_FOR_KINDS.flatMap((kind) => {
    const ofKind = days.filter((day) => day.kind === kind);
    if (!ofKind.length) {
      return [];
    }
    const total = { site: 0, agent: 0, none: 0, few: 0 };
    const terms = new Map<string, { row: TermRow; days: Set<string> }>();
    for (const day of ofKind) {
      total[day.channel] += day.searches;
      total.none += day.none;
      total.few += day.few;
      for (const [id, { none, few }] of Object.entries(day.terms)) {
        const label = nameOf(kind, id);
        if (!label || none + few === 0) {
          continue;
        }
        const term = terms.get(id) ?? {
          row: { id, label, none: 0, few: 0, site: 0, agent: 0, days: 0 },
          days: new Set<string>(),
        };
        term.row.none += none;
        term.row.few += few;
        term.row[day.channel] += none + few;
        term.days.add(day.day);
        terms.set(id, term);
      }
    }
    return [
      {
        kind,
        ...total,
        terms: [...terms.values()]
          .map(({ row, days: seen }) => ({ ...row, days: seen.size }))
          .sort(
            (left, right) =>
              right.none - left.none ||
              right.few - left.few ||
              left.label.localeCompare(right.label),
          ),
      },
    ];
  });
}
