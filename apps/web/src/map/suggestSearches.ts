import { searchTerms } from "./projections";
import type { PublicMapFieldItem } from "./types";

export type SearchSuggestion =
  | { kind: "search"; id: string; query: string; recent: boolean }
  | {
      kind: "item";
      id: string;
      itemId: string;
      title: string;
      detail: string;
      itemKind: PublicMapFieldItem["kind"];
    };

const RECENT_SHOWN = 3;
const ITEMS_SHOWN = 6;

function itemDetail(item: PublicMapFieldItem): string {
  if (item.kind === "event") {
    return item.eventDateLabel ?? "Event";
  }
  if (item.kind === "job") {
    return "Employer";
  }
  return item.locationLabel || "Place";
}

function titleMatches(title: string, text: string): boolean {
  const lower = title.toLowerCase();
  return (
    lower.startsWith(text) ||
    lower.split(/[\s\-/&]+/).some((word) => word.startsWith(text))
  );
}

/**
 * What the search box offers while someone types: the words as typed, their
 * matching recent searches, then places, employers and events by name.
 */
export function searchSuggestions(
  query: string,
  items: readonly PublicMapFieldItem[],
  recent: readonly string[],
): SearchSuggestion[] {
  const text = query.trim().toLowerCase();
  if (!text) {
    return recent.slice(0, RECENT_SHOWN).map((entry) => ({
      kind: "search",
      id: `recent:${entry}`,
      query: entry,
      recent: true,
    }));
  }
  const searches: SearchSuggestion[] = [
    { kind: "search", id: "typed", query: query.trim(), recent: false },
    ...recent
      .filter((entry) => {
        const lower = entry.toLowerCase();
        return lower !== text && lower.includes(text);
      })
      .slice(0, RECENT_SHOWN)
      .map((entry) => ({
        kind: "search" as const,
        id: `recent:${entry}`,
        query: entry,
        recent: true,
      })),
  ];
  if (text.length < 2) {
    return searches;
  }
  // Names first, then anything the board itself would show for these words,
  // so the menu previews the results instead of only echoing the typing.
  const terms = searchTerms(query);
  const byName = items.filter((item) => titleMatches(item.title, text));
  const byText = items.filter(
    (item) =>
      !byName.includes(item) &&
      terms.length > 0 &&
      terms.every((term) => item.searchText.includes(term)),
  );
  const named = [...byName, ...byText].slice(0, ITEMS_SHOWN).map(
    (item): SearchSuggestion => ({
      kind: "item",
      id: `item:${item.id}`,
      itemId: item.id,
      title: item.title,
      detail: itemDetail(item),
      itemKind: item.kind,
    }),
  );
  return [...searches, ...named];
}
