"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  useEffect,
  useRef,
  useState,
  useTransition,
  type ComponentType,
  type RefObject,
} from "react";

import styles from "./CommandMenu.module.css";
import {
  KEPT_FILTERS,
  SAVED_PATH,
  yourPlaces,
  type ShellPlaceKey,
  type YourPlace,
} from "./publicNavigation";
import { useShellPlaces, useSignedIn } from "./useShellPlaces";

import { useReportPending } from "@/components/common/navigationPending";
import { Sheet } from "@/components/patterns/Sheet";
import { Autocomplete } from "@/components/ui/Autocomplete";
import { Input } from "@/components/ui/Input";
import { Key } from "@/components/ui/Key";
import {
  BookmarkSimple,
  Bot,
  Briefcase,
  Buildings,
  Calendar,
  CurrencyDollar,
  GridFour,
  MagnifyingGlass,
  MapTrifold,
  Plus,
} from "@/icons";
import { useShellYours } from "@/profile/yourProjectsStore";
import { MAP_PATH } from "@/search/view";

type IconType = ComponentType<{ size?: number; "aria-hidden"?: boolean }>;

/** One row of the menu: a place to go, or a search to run. */
export interface CommandItem {
  readonly key: string;
  readonly label: string;
  readonly href: string;
  readonly icon: IconType;
}

/*
 * The lists the site search box searches, each by its own address (`?q=`),
 * the same GET the box sends: the menu runs the box's search, it does not
 * keep one of its own.
 */
const SEARCHES = [
  { key: "jobs", noun: "jobs", action: "/jobs", icon: Briefcase },
  { key: "events", noun: "events", action: "/events", icon: Calendar },
  {
    key: "organizations",
    noun: "organizations",
    action: "/organizations",
    icon: Buildings,
  },
  {
    key: "funding",
    noun: "funding",
    action: "/funding",
    icon: CurrencyDollar,
  },
  { key: "map", noun: "the map", action: MAP_PATH, icon: MapTrifold },
] as const;

const PLACE_ICONS = {
  jobs: Briefcase,
  events: Calendar,
  organizations: Buildings,
  funding: CurrencyDollar,
  projects: GridFour,
  agents: Bot,
  saved: BookmarkSimple,
  start: Plus,
} satisfies Record<ShellPlaceKey | YourPlace["key"], IconType>;

/** Your own projects, each at its room; none signed out. */
function useProjects(): CommandItem[] {
  return (useShellYours()?.projects ?? []).map((project) => ({
    key: `project-${project.id}`,
    label: project.name,
    href: project.path,
    icon: GridFour,
  }));
}

/** The places: Buffalo's, then the map, then yours. */
function usePlaces(): CommandItem[] {
  const signedIn = useSignedIn();
  const places = useShellPlaces();
  const start = places.find((place) => place.key === "projects");
  const projects = useShellYours()?.projects.length ?? 0;
  const yours: CommandItem[] = signedIn
    ? yourPlaces(projects).map((place) => ({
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
                icon: Plus,
              },
            ]
          : []),
        {
          key: "go-saved",
          label: "Saved",
          href: SAVED_PATH,
          icon: BookmarkSimple,
        },
      ];
  const buffalo = places
    .filter((place) => place.key !== "projects")
    .map((place) => ({
      key: `go-${place.key}`,
      label: place.label,
      href: place.href,
      icon: PLACE_ICONS[place.key],
    }));
  return [
    ...buffalo,
    { key: "go-map", label: "Map", href: MAP_PATH, icon: MapTrifold },
    ...yours,
  ];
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
  const here = SEARCHES.filter((search) => pathname.startsWith(search.action));
  const searches = [
    ...here,
    ...SEARCHES.filter((search) => !here.includes(search)),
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
      key: `search-${search.key}`,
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
  return [...matching, ...searches];
}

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

/** Opens the menu from a control: the sidebar's Search on a page with no list to search. */
export function openCommandMenu() {
  window.dispatchEvent(new Event(OPEN_EVENT));
}

/**
 * ⌘K (Ctrl+K): the site's one search, on every page: go anywhere or search
 * any list, keyboard first. The arrows move, Enter goes, Escape closes. A
 * page's own field (Projects' filter) takes "/", never ⌘K. Built on `Sheet`,
 * so on a phone it is a drawer at the foot of the window.
 */
export function CommandMenu() {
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
          onGo={(href) => {
            setOpen(false);
            startGoing(() => router.push(href));
          }}
        />
      </Sheet>
    </div>
  );
}

function CommandList({
  field,
  onGo,
}: {
  field: RefObject<HTMLInputElement | null>;
  onGo: (href: string) => void;
}) {
  const [query, setQuery] = useState("");
  const places = usePlaces();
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
            placeholder="Go to, or search Buffalo…"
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
              onClick={() => onGo(item.href)}
            >
              <item.icon size={16} aria-hidden />
              <span className={styles["words"]}>{item.label}</span>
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
