"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  useEffect,
  useRef,
  useState,
  useTransition,
  type RefObject,
} from "react";

import styles from "./CommandMenu.module.css";
import { PLACE_ICONS, type PlaceIcon } from "./placeIcons";
import {
  KEPT_FILTERS,
  shellPlaces,
  SAVED,
  SITE_SEARCHES,
  isUnder,
  yourPlaces,
  type ShellCounts,
} from "./publicNavigation";
import { useSignedIn } from "./useShellSession";
import { leaveWords } from "./wordsOnTheWay";

import { useReportPending } from "@/components/common/navigationPending";
import { Sheet } from "@/components/patterns/Sheet";
import { Autocomplete } from "@/components/ui/Autocomplete";
import { Input } from "@/components/ui/Input";
import { Key } from "@/components/ui/Key";
import { MagnifyingGlass } from "@/icons";
import { useShellYours } from "@/profile/yourProjectsStore";

/** One row of the menu: a place to go, or a search to run. */
export interface CommandItem {
  readonly key: string;
  readonly label: string;
  readonly href: string;
  readonly icon: PlaceIcon;
  /** How much is there: "3,928". */
  readonly count?: string | undefined;
  /** Words to take home to the working screens, not a place to go. */
  readonly said?: string;
}

/** Your own projects, each at its room; none signed out. */
function useProjects(): CommandItem[] {
  return (useShellYours()?.projects ?? []).map((project) => ({
    key: `project-${project.id}`,
    label: project.name,
    href: project.path,
    icon: PLACE_ICONS.projects,
  }));
}

/** The places: Buffalo's, then yours. */
function usePlaces(counts: ShellCounts): CommandItem[] {
  const signedIn = useSignedIn();
  const places = shellPlaces();
  const start = places.find((place) => place.key === "projects");
  const projects = useShellYours()?.projects.length ?? 0;
  const yours: CommandItem[] = signedIn
    ? [...yourPlaces(projects), SAVED].map((place) => ({
        key: `go-${place.key}`,
        label: place.label,
        href: place.href,
        icon: PLACE_ICONS[place.key],
      }))
    : [
        ...(start
          ? [
              {
                key: "go-start",
                label: start.label,
                href: start.href,
                icon: PLACE_ICONS.start,
              },
            ]
          : []),
        {
          key: "go-saved",
          label: SAVED.label,
          href: SAVED.href,
          icon: PLACE_ICONS.saved,
        },
      ];
  const buffalo = places
    .filter((place) => place.key !== "projects")
    .map((place) => ({
      key: `go-${place.key}`,
      label: place.label,
      href: place.href,
      icon: PLACE_ICONS[place.key],
      count: counts[place.key]?.count
        ? counts[place.key]?.count.toLocaleString("en-US")
        : undefined,
    }));
  return [...buffalo, ...yours];
}

/**
 * What the menu lists for the words typed: with none, every place; with
 * some, your projects and then the places whose names match, then a search
 * of each list for them, the list you are on first.
 */
export function commandItems(
  query: string,
  places: readonly CommandItem[],
  projects: readonly CommandItem[] = [],
  pathname = "",
  current: URLSearchParams = new URLSearchParams(),
): CommandItem[] {
  const words = query.trim();
  if (!words) {
    return [...places];
  }
  const lists = Object.values(SITE_SEARCHES);
  const here = lists.filter((search) => isUnder(search.action, pathname));
  const searches = [
    ...here,
    ...lists.filter((search) => !here.includes(search)),
  ].map((search) => {
    const next = new URLSearchParams({ q: words });
    // The list you are on keeps its filters; another list starts clean.
    for (const name of here.includes(search) ? KEPT_FILTERS : []) {
      const value = current.get(name);
      if (value) {
        next.set(name, value);
      }
    }
    return {
      key: `search-${search.action}`,
      label: `Search ${search.noun} for “${words}”`,
      href: `${search.action}?${next.toString().replaceAll("+", "%20")}`,
      icon: MagnifyingGlass,
    };
  });
  const lower = words.toLowerCase();
  // What is named by the words typed is where they meant to go: it leads.
  const matching = [...projects, ...places].filter((item) =>
    item.label.toLowerCase().includes(lower),
  );
  const say: CommandItem = {
    key: "say",
    label: `“${words}”`,
    href: "/",
    icon: PLACE_ICONS.start,
    said: words,
  };
  // Several words are something somebody wants, not the name of a place.
  return isSentence(words)
    ? [say, ...matching, ...searches]
    : [...matching, ...searches, say];
}

/** "I make hot sauce", "welding job no nights": more than a name or a word. */
export const isSentence = (words: string): boolean =>
  words.trim().split(/\s+/u).length > 2;

/** Whether this key press asks for the menu: ⌘K, or Ctrl+K off a Mac. */
function asksForMenu(event: KeyboardEvent): boolean {
  return (
    (event.metaKey || event.ctrlKey) &&
    !event.altKey &&
    !event.shiftKey &&
    event.key.toLowerCase() === "k"
  );
}

const OPEN_EVENT = "buffalo:search";

/** Opens the menu from a control: the box at the foot of a page. */
export function openCommandMenu() {
  window.dispatchEvent(new Event(OPEN_EVENT));
}

/**
 * ⌘K (Ctrl+K): the site's one search, on every page: go anywhere or search
 * any list, keyboard first. The arrows move, Enter goes, Escape closes. A
 * page's own field (Projects' filter) takes "/", never ⌘K. Built on `Sheet`,
 * so on a phone it is a drawer at the foot of the window.
 */
export function CommandMenu({ counts = {} }: { counts?: ShellCounts }) {
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const [going, startGoing] = useTransition();
  const field = useRef<HTMLInputElement>(null);
  // The brand's flames show the move, as they do for a link.
  useReportPending(going);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (!asksForMenu(event)) {
        return;
      }
      event.preventDefault();
      setOpen((was) => !was);
    };
    const onOpen = () => setOpen(true);
    document.addEventListener("keydown", onKey);
    window.addEventListener(OPEN_EVENT, onOpen);
    return () => {
      document.removeEventListener("keydown", onKey);
      window.removeEventListener(OPEN_EVENT, onOpen);
    };
  }, []);

  if (!open) {
    return null;
  }
  return (
    // Sheets mount inside the nearest [data-instrument].
    <div data-instrument="" className={styles["holder"]}>
      <Sheet
        title="Go to"
        instant
        initialFocus={field}
        onClose={() => setOpen(false)}
      >
        <CommandList
          field={field}
          counts={counts}
          onGo={({ href, said }) => {
            setOpen(false);
            if (said) {
              leaveWords(said);
            }
            startGoing(() => router.push(href));
          }}
        />
      </Sheet>
    </div>
  );
}

function CommandList({
  field,
  counts,
  onGo,
}: {
  field: RefObject<HTMLInputElement | null>;
  counts: ShellCounts;
  onGo: (item: CommandItem) => void;
}) {
  const [query, setQuery] = useState("");
  const places = usePlaces(counts);
  const items = commandItems(
    query,
    places,
    useProjects(),
    usePathname() ?? "",
    useSearchParams(),
  );
  return (
    <div className={styles["menu"]}>
      <Autocomplete.Root
        items={items}
        inline
        open
        mode="none"
        autoHighlight="always"
        value={query}
        itemToStringValue={(item: CommandItem) => item.label}
        onValueChange={(next, details) => {
          // Choosing a row goes there; the words stay what was typed.
          if (details.reason !== "item-press") {
            setQuery(next);
          }
        }}
      >
        <div className={styles["field"]}>
          <MagnifyingGlass size={16} aria-hidden />
          <Autocomplete.Input
            ref={field}
            aria-label="Go to a place or a project, or search jobs, events, organizations and funding"
            placeholder="I make hot sauce, a welding job, free events…"
            render={<Input variant="surface" />}
            spellCheck={false}
            autoComplete="off"
          />
        </div>
        <Autocomplete.List className={styles["list"]}>
          {(item: CommandItem) => (
            <Autocomplete.Item
              key={item.key}
              value={item}
              className={styles["option"]}
              onClick={() => onGo(item)}
            >
              <item.icon size={16} aria-hidden />
              <span className={styles["words"]}>{item.label}</span>
              {item.said ? (
                <span className={styles["count"]}>See what’s open for it</span>
              ) : null}
              {item.count ? (
                <span className={styles["count"]}>{item.count}</span>
              ) : null}
              <span className={styles["enter"]}>
                <Key>↵</Key>
              </span>
            </Autocomplete.Item>
          )}
        </Autocomplete.List>
      </Autocomplete.Root>
      <p className={styles["keys"]} aria-hidden>
        <Key>↑</Key>
        <Key>↓</Key> to move · <Key>↵</Key> to go · <Key>esc</Key> to close
      </p>
    </div>
  );
}
