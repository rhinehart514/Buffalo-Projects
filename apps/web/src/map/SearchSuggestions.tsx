"use client";

import styles from "./SearchSuggestions.module.css";
import type { SearchSuggestion } from "./suggestSearches";

import {
  Autocomplete,
  type AutocompleteContentProps,
} from "@/components/ui/Autocomplete";
import {
  Briefcase,
  CalendarDots,
  MagnifyingGlass,
  MapPin,
  RotateCcw,
} from "@/icons";

const ICONS = {
  job: Briefcase,
  event: CalendarDots,
  venue: MapPin,
} as const;

/** The typed words in regular weight, the rest of the suggestion in bold. */
function Completion({ text, typed }: { text: string; typed: string }) {
  const start = text.toLowerCase().indexOf(typed.trim().toLowerCase());
  if (!typed.trim() || start < 0) {
    return <span>{text}</span>;
  }
  const end = start + typed.trim().length;
  return (
    <span>
      <b>{text.slice(0, start)}</b>
      {text.slice(start, end)}
      <b>{text.slice(end)}</b>
    </span>
  );
}

/** What the input reads back for a suggestion, and how Base UI names it. */
export function suggestionText(suggestion: SearchSuggestion) {
  return suggestion.kind === "search" ? suggestion.query : suggestion.title;
}

/**
 * The search box's suggestion plate. Render it inside `Autocomplete.Root`,
 * which keeps focus in the input and owns the arrow, Enter and Escape keys.
 */
export function SearchSuggestions({
  anchor,
  query,
  suggestions,
  onPick,
}: {
  anchor: AutocompleteContentProps["anchor"];
  query: string;
  suggestions: readonly SearchSuggestion[];
  onPick: (suggestion: SearchSuggestion) => void;
}) {
  const sections = [
    {
      label: query.trim() ? "Searches" : "Recent",
      entries: suggestions.flatMap((suggestion, index) =>
        suggestion.kind === "search" ? [{ suggestion, index }] : [],
      ),
    },
    {
      label: "On the map",
      entries: suggestions.flatMap((suggestion, index) =>
        suggestion.kind === "item" ? [{ suggestion, index }] : [],
      ),
    },
  ].filter((section) => section.entries.length);
  return (
    <Autocomplete.Content
      anchor={anchor}
      className={styles["panel"]}
      positionerClassName={styles["positioner"]}
    >
      <Autocomplete.List
        aria-label="Search suggestions"
        className={styles["list"]}
      >
        {sections.map((section) => (
          <Autocomplete.Group key={section.label} className={styles["section"]}>
            <Autocomplete.GroupLabel className={styles["head"]}>
              {section.label}
            </Autocomplete.GroupLabel>
            {section.entries.map(({ suggestion, index }) => {
              const Icon =
                suggestion.kind === "item"
                  ? ICONS[suggestion.itemKind]
                  : suggestion.recent
                    ? RotateCcw
                    : MagnifyingGlass;
              return (
                <Autocomplete.Item
                  key={suggestion.id}
                  value={suggestion}
                  index={index}
                  className={styles["option"]}
                  onClick={() => onPick(suggestion)}
                >
                  <span className={styles["icon"]} aria-hidden>
                    <Icon />
                  </span>
                  {suggestion.kind === "search" ? (
                    <Completion text={suggestion.query} typed={query} />
                  ) : (
                    <>
                      <span className={styles["label"]}>
                        {suggestion.title}
                      </span>
                      <span className={styles["detail"]}>
                        {suggestion.detail}
                      </span>
                    </>
                  )}
                </Autocomplete.Item>
              );
            })}
          </Autocomplete.Group>
        ))}
      </Autocomplete.List>
      <p className={styles["keys"]} aria-hidden>
        <span>
          <kbd>↑</kbd>
          <kbd>↓</kbd> to move
        </span>
        <span>
          <kbd>Enter</kbd> to choose
        </span>
        <span>
          <kbd>Esc</kbd> to close
        </span>
      </p>
    </Autocomplete.Content>
  );
}
