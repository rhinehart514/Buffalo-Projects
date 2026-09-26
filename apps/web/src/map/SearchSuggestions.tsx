"use client";

import styles from "./SearchSuggestions.module.css";
import type { SearchSuggestion } from "./suggestSearches";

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

export function suggestionOptionId(listId: string, index: number) {
  return `${listId}-${index}`;
}

/** The search box's suggestion list; the input keeps focus and the keys. */
export function SearchSuggestions({
  id,
  query,
  suggestions,
  activeIndex,
  onPick,
  onHover,
}: {
  id: string;
  query: string;
  suggestions: readonly SearchSuggestion[];
  activeIndex: number;
  onPick: (suggestion: SearchSuggestion) => void;
  onHover: (index: number) => void;
}) {
  const sections = [
    {
      label: query.trim() ? "Searches" : "Recent",
      entries: suggestions.flatMap((suggestion, index) =>
        suggestion.kind === "search" ? [{ suggestion, index }] : [],
      ),
    },
    {
      label: "Places and employers",
      entries: suggestions.flatMap((suggestion, index) =>
        suggestion.kind === "item" ? [{ suggestion, index }] : [],
      ),
    },
  ].filter((section) => section.entries.length);
  return (
    <div className={styles["panel"]}>
      <div
        id={id}
        role="listbox"
        aria-label="Search suggestions"
        className={styles["list"]}
      >
        {sections.map((section, sectionIndex) => (
          <div
            key={section.label}
            role="group"
            aria-labelledby={`${id}-group-${sectionIndex}`}
            className={styles["section"]}
          >
            <div
              id={`${id}-group-${sectionIndex}`}
              className={styles["head"]}
              aria-hidden
            >
              {section.label}
            </div>
            {section.entries.map(({ suggestion, index }) => {
              const Icon =
                suggestion.kind === "item"
                  ? ICONS[suggestion.itemKind]
                  : suggestion.recent
                    ? RotateCcw
                    : MagnifyingGlass;
              return (
                // Combobox pattern: focus stays in the search box, which handles
                // arrow keys and Enter through aria-activedescendant.
                // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/interactive-supports-focus
                <div
                  key={suggestion.id}
                  id={suggestionOptionId(id, index)}
                  role="option"
                  aria-selected={index === activeIndex}
                  className={styles["option"]}
                  // Keep focus in the search box while choosing with the pointer.
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => onPick(suggestion)}
                  onMouseMove={() => onHover(index)}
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
                </div>
              );
            })}
          </div>
        ))}
      </div>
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
    </div>
  );
}
