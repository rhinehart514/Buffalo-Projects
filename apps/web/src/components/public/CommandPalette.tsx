"use client";

import { useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
} from "react";

import styles from "./CommandPalette.module.css";
import type { ShellPlace } from "./publicNavigation";

import { Link } from "@/components/common/Link";
import { Sheet } from "@/components/patterns/Sheet";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Key } from "@/components/ui/Key";
import { MagnifyingGlass } from "@/icons";
import { fuzzyMatch } from "@/lib/fuzzyMatch";
import type { QuickFindHit, QuickFindResult } from "@/map/quickFind";
import { logger } from "@/utils/logger";

export type PaletteSearch = (
  query: string,
  signal: AbortSignal,
) => Promise<QuickFindResult>;

/** Asks the site's quick-find route; a non-2xx answer is an error. */
export const searchRecords: PaletteSearch = async (query, signal) => {
  const response = await fetch(`/api/search?q=${encodeURIComponent(query)}`, {
    signal,
    headers: { Accept: "application/json" },
  });
  if (!response.ok) {
    throw new Error(`Search answered ${response.status}`);
  }
  return (await response.json()) as QuickFindResult;
};

/** Wait this long after the last letter before asking the server. */
const DEBOUNCE_MS = 200;

interface PaletteOption {
  readonly id: string;
  readonly title: string;
  readonly detail: string | null;
  readonly href: string;
  readonly indices: readonly number[];
}

interface PaletteGroup {
  readonly label: string;
  readonly options: readonly PaletteOption[];
}

type Remote =
  | { readonly status: "idle" }
  | {
      readonly status: "ready";
      readonly query: string;
      readonly result: QuickFindResult;
    }
  | { readonly status: "error"; readonly query: string };

/** Pages first, then each noun, in the order the sidebar lists them. */
export function paletteGroups(
  places: readonly ShellPlace[],
  query: string,
  result: QuickFindResult | null,
): PaletteGroup[] {
  const pages: PaletteOption[] = [];
  for (const place of places) {
    const match = fuzzyMatch(query, place.label);
    if (match) {
      pages.push({
        id: `page:${place.href}`,
        title: place.label,
        detail: null,
        href: place.href,
        indices: match.indices,
      });
    }
  }
  // Records from the last answer stay while the next is on its way, narrowed
  // by the letters typed since, so the list never blanks between keys.
  const records = (prefix: string, hits: readonly QuickFindHit[]) =>
    hits.flatMap((hit) => {
      const match = fuzzyMatch(query, hit.title);
      return match
        ? [
            {
              id: `${prefix}:${hit.href}`,
              title: hit.title,
              detail: hit.detail || null,
              href: hit.href,
              indices: match.indices,
            },
          ]
        : [];
    });
  const groups: PaletteGroup[] = [
    { label: "Pages", options: pages },
    ...(result
      ? [
          { label: "Jobs", options: records("job", result.jobs) },
          { label: "Events", options: records("event", result.events) },
          {
            label: "Organizations",
            options: records("organization", result.organizations),
          },
        ]
      : []),
  ];
  return groups.filter((group) => group.options.length > 0);
}

/** The title with the letters the query landed on drawn heavier. */
function Highlighted({
  text,
  indices,
}: {
  text: string;
  indices: readonly number[];
}) {
  if (indices.length === 0) {
    return text;
  }
  const hits = new Set(indices);
  const parts: ReactNode[] = [];
  let run = "";
  let runIsHit = hits.has(0);
  const flush = (key: number) => {
    if (run) {
      parts.push(
        runIsHit ? (
          <b key={key} className={styles["hit"]}>
            {run}
          </b>
        ) : (
          run
        ),
      );
    }
  };
  [...text].forEach((char, index) => {
    const isHit = hits.has(index);
    if (isHit !== runIsHit) {
      flush(index);
      run = "";
      runIsHit = isHit;
    }
    run += char;
  });
  flush(text.length);
  return parts;
}

/**
 * Cmd/Ctrl+K: one field that finds the site's pages by name and jobs, events
 * and organizations by the letters typed, grouped by noun. The arrow keys
 * move, Enter opens, Escape clears what was typed and then closes.
 */
export function CommandPalette({
  places,
  onClose,
  search = searchRecords,
}: {
  places: readonly ShellPlace[];
  onClose: () => void;
  search?: PaletteSearch;
}) {
  const router = useRouter();
  const listId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [remote, setRemote] = useState<Remote>({ status: "idle" });
  // Bumped by "Try again" to ask for the same words once more.
  const [attempt, setAttempt] = useState(0);
  const [active, setActive] = useState(0);
  const trimmed = query.trim();

  useEffect(() => {
    if (!trimmed) {
      return;
    }
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      void (async () => {
        try {
          const result = await search(trimmed, controller.signal);
          setRemote({ status: "ready", query: trimmed, result });
        } catch (error) {
          if (controller.signal.aborted) {
            return;
          }
          // The palette says it failed and offers a retry; the cause goes
          // to the log for whoever is debugging.
          logger.error("Command palette search failed:", error);
          setRemote({ status: "error", query: trimmed });
        }
      })();
    }, DEBOUNCE_MS);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [trimmed, search, attempt]);

  // Escape is the dialog's close key; while something is typed it clears the
  // field instead. A native listener on the field stops the key before the
  // dialog's own listener on the document sees it. The field mounts a render
  // after the palette (inside the sheet's portal), so it attaches by ref.
  const attachInput = useCallback((input: HTMLInputElement | null) => {
    inputRef.current = input;
    if (!input) {
      return;
    }
    const clear = (event: KeyboardEvent) => {
      if (event.key === "Escape" && input.value !== "") {
        event.preventDefault();
        event.stopPropagation();
        setQuery("");
        setActive(0);
      }
    };
    input.addEventListener("keydown", clear);
    return () => input.removeEventListener("keydown", clear);
  }, []);

  const result = trimmed && remote.status === "ready" ? remote.result : null;
  const groups = useMemo(
    () => paletteGroups(places, trimmed, result),
    [places, trimmed, result],
  );
  const options = groups.flatMap((group) => group.options);
  const activeIndex = Math.min(active, Math.max(options.length - 1, 0));
  const activeOption = options[activeIndex];
  const answered = remote.status !== "idle" && remote.query === trimmed;
  const loading = Boolean(trimmed) && !answered;
  const failed = answered && remote.status === "error";

  const open = (option: PaletteOption | undefined) => {
    if (!option) {
      return;
    }
    onClose();
    router.push(option.href);
  };

  const onKeyDown = (event: ReactKeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (options.length === 0) {
        return;
      }
      const step = event.key === "ArrowDown" ? 1 : -1;
      setActive((activeIndex + step + options.length) % options.length);
    } else if (event.key === "Home" && options.length > 0) {
      event.preventDefault();
      setActive(0);
    } else if (event.key === "End" && options.length > 0) {
      event.preventDefault();
      setActive(options.length - 1);
    } else if (event.key === "Enter") {
      event.preventDefault();
      open(activeOption);
    }
  };

  let status: ReactNode = null;
  if (failed) {
    status = (
      <div className={styles["state"]}>
        <p>Search didn’t load.</p>
        <Button
          variant="secondary"
          size="sm"
          onClick={() => {
            setRemote({ status: "idle" });
            setAttempt((count) => count + 1);
          }}
        >
          Try again
        </Button>
      </div>
    );
  } else if (loading && options.length === 0) {
    status = (
      <p className={styles["state"]}>
        Searching jobs, events and organizations…
      </p>
    );
  } else if (trimmed && options.length === 0) {
    status = <p className={styles["state"]}>Nothing matches “{trimmed}”.</p>;
  }

  let index = -1;
  return (
    <Sheet title="Search Buffalo" onClose={onClose} initialFocus={inputRef}>
      <div className={styles["palette"]} data-command-palette>
        <div className={styles["field"]}>
          <MagnifyingGlass aria-hidden />
          <Input
            ref={attachInput}
            variant="surface"
            className={styles["input"]}
            role="combobox"
            aria-label="Search pages, jobs, events and organizations"
            aria-expanded={options.length > 0}
            aria-controls={listId}
            aria-autocomplete="list"
            aria-activedescendant={
              activeOption ? `${listId}-${activeIndex}` : undefined
            }
            autoComplete="off"
            spellCheck={false}
            maxLength={80}
            placeholder="Jobs, events, organizations, pages"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              setActive(0);
            }}
            onKeyDown={onKeyDown}
          />
        </div>
        <div className={styles["results"]}>
          <div
            id={listId}
            role="listbox"
            aria-label="Results"
            className={styles["list"]}
          >
            {groups.map((group) => (
              <div
                key={group.label}
                role="group"
                aria-labelledby={`${listId}-${group.label}`}
                className={styles["group"]}
              >
                <div
                  id={`${listId}-${group.label}`}
                  className={styles["label"]}
                >
                  {group.label}
                </div>
                {group.options.map((option) => {
                  index += 1;
                  const at = index;
                  return (
                    // A real link, so a middle click or Cmd-click opens a tab;
                    // focus stays in the field (aria-activedescendant).
                    <Link
                      key={option.id}
                      href={option.href}
                      tabIndex={-1}
                      id={`${listId}-${at}`}
                      role="option"
                      aria-selected={at === activeIndex}
                      data-active={at === activeIndex || undefined}
                      className={styles["option"]}
                      onPointerMove={() => {
                        if (at !== activeIndex) {
                          setActive(at);
                        }
                      }}
                      onClick={(event) => {
                        if (
                          !event.metaKey &&
                          !event.ctrlKey &&
                          !event.shiftKey
                        ) {
                          onClose();
                        }
                      }}
                    >
                      <span className={styles["title"]}>
                        <Highlighted
                          text={option.title}
                          indices={option.indices}
                        />
                      </span>
                      {option.detail ? (
                        <span className={styles["detail"]}>
                          {option.detail}
                        </span>
                      ) : null}
                    </Link>
                  );
                })}
              </div>
            ))}
          </div>
          {/* Always mounted, so what it says is announced when it changes. */}
          <div role="status" className={styles["status"]}>
            {status}
            {!status && trimmed && !loading ? (
              <span className={styles["live"]}>
                {options.length} {options.length === 1 ? "result" : "results"}
              </span>
            ) : null}
          </div>
        </div>
        <div className={styles["foot"]} aria-hidden>
          <span>
            <Key>↑</Key>
            <Key>↓</Key> move
          </span>
          <span>
            <Key>↵</Key> open
          </span>
          <span>
            <Key>esc</Key> {query ? "clear" : "close"}
          </span>
        </div>
      </div>
    </Sheet>
  );
}
