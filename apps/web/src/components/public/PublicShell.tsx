"use client";

import { usePathname } from "next/navigation";
import {
  Fragment,
  Suspense,
  useEffect,
  useRef,
  useState,
  type ComponentType,
  type ReactNode,
} from "react";

import { BuffaloProjectsMark } from "./BuffaloProjectsMark";
import {
  isShellPlaceCurrent,
  keepsOwnChrome,
  siteSearchFor,
  type ShellCount,
  type ShellCounts,
  type ShellPlace,
  type ShellPlaceKey,
} from "./publicNavigation";
import styles from "./PublicShell.module.css";
import { PublicShellNav } from "./PublicShellNav";
import { PublicShellSearch } from "./PublicShellSearch";
import { useHomeHref, useShellPlaces } from "./useShellPlaces";
import { YouMenu, YouTrigger } from "./YouMenu";

import { Link } from "@/components/common/Link";
import { Sheet } from "@/components/patterns/Sheet";
import { Button } from "@/components/ui/Button";
import {
  BookmarkSimple,
  Briefcase,
  Buildings,
  Calendar,
  CaretUpDown,
  CurrencyDollar,
  GridFour,
  Menu,
} from "@/icons";
import { cn } from "@/lib/utils";
import { MAP_PATH } from "@/map/view";
import { useAuthStore } from "@/stores/authStore";

const PLACE_ICONS: Record<
  ShellPlaceKey,
  ComponentType<{ size?: number; "aria-hidden"?: boolean }>
> = {
  jobs: Briefcase,
  events: Calendar,
  projects: GridFour,
  organizations: Buildings,
  funding: CurrencyDollar,
};

/** What you saved: the jobs and events you kept, on the map. */
const SAVED_HREF = `${MAP_PATH}?saved=1`;

export type { ShellCount, ShellCounts };

/** Whether a key press lands in something a person is typing into. */
function isTyping(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable ||
      ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName))
  );
}

/** A page that brings its own search field (the map, the Projects canvas). */
function pageOwnField(): HTMLElement | null {
  return document.querySelector<HTMLElement>("[data-shell-bar]");
}

// ── Parts ──────────────────────────────────────────────────────────────

function PlaceLink({
  place,
  current,
  count,
  onNavigate,
}: {
  place: ShellPlace;
  current: boolean;
  count?: ShellCount | undefined;
  onNavigate?: () => void;
}) {
  const PlaceIcon = PLACE_ICONS[place.key];
  return (
    <Link
      href={place.href}
      aria-current={current ? "page" : undefined}
      className={styles["place"]}
      onClick={onNavigate}
    >
      <PlaceIcon size={16} aria-hidden />
      <span className={styles["word"]}>{place.label}</span>
      {count === undefined ? null : (
        <span
          className={styles["count"]}
          title={`${count.count.toLocaleString("en-US")} ${count.window}`}
        >
          {count.count.toLocaleString("en-US")}
          <span className="sr-only"> {count.window}</span>
        </span>
      )}
    </Link>
  );
}

/**
 * The jobs and events you kept, for everyone, signed in or not. It sits under
 * Projects (Your projects, signed in): yours, not one of Buffalo's places.
 */
function SavedLink({ onNavigate }: { onNavigate?: (() => void) | undefined }) {
  return (
    <Link
      href={SAVED_HREF}
      className={styles["place"]}
      data-saved-link
      onClick={onNavigate}
    >
      <BookmarkSimple size={16} aria-hidden />
      <span className={styles["word"]}>Saved</span>
    </Link>
  );
}

/** The places as a list, Saved right after Projects. */
function PlaceList({
  places,
  current,
  counts,
  onNavigate,
}: {
  places: readonly ShellPlace[];
  current: (place: ShellPlace) => boolean;
  counts: ShellCounts;
  onNavigate?: () => void;
}) {
  return (
    <ul>
      {places.map((place) => (
        <Fragment key={place.key}>
          <li>
            <PlaceLink
              place={place}
              current={current(place)}
              count={counts[place.key]}
              onNavigate={onNavigate}
            />
          </li>
          {place.key === "projects" ? (
            <li>
              <SavedLink onNavigate={onNavigate} />
            </li>
          ) : null}
        </Fragment>
      ))}
    </ul>
  );
}

function Account({ row = false }: { row?: boolean }) {
  const [open, setOpen] = useState(false);
  const name = useAuthStore((state) => state.user?.displayName ?? null);
  return (
    <YouMenu
      open={open}
      onOpenChange={setOpen}
      trigger={
        <Button
          variant="ghost"
          size="content"
          data-shell-control
          data-account
          aria-label="Your account"
        />
      }
    >
      <YouTrigger avatarSize={row ? 24 : 32} />
      {row && name ? <span className={styles["word"]}>{name}</span> : null}
      {row ? <CaretUpDown size={14} aria-hidden /> : null}
    </YouMenu>
  );
}

/**
 * The public site's frame, as the Library's sidebar draws it. At 1024px and
 * wider a 232px sidebar holds the brand, the places with their counts, and
 * your avatar menu (settings, sign out) at its foot. Narrower, a compact top
 * bar opens the same places in a sheet. Every page ends with the one search
 * bar, which searches the list you are on (12/10); a page with its own field
 * (the map, the Projects canvas) keeps that one instead. Art-directed pages
 * keep the top bar.
 */
export function PublicShell({
  counts = {},
  children,
}: {
  /** Open records per place, from the published snapshots. */
  counts?: ShellCounts;
  children: ReactNode;
}) {
  // Null outside a route match (a not-found page rendered on its own).
  const pathname = usePathname() ?? "";
  const ownChrome = keepsOwnChrome(pathname);
  const places = useShellPlaces();
  const home = useHomeHref();
  const [menu, setMenu] = useState(false);
  const search = siteSearchFor(pathname, counts);
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (ownChrome) {
      return;
    }
    const focus = (event: KeyboardEvent) => {
      const command =
        (event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k";
      const slash =
        event.key === "/" &&
        !event.metaKey &&
        !event.ctrlKey &&
        !event.altKey &&
        !isTyping(event.target);
      if (!command && !slash) {
        return;
      }
      // One search field: a page that brings its own (the map, the canvas
      // bar on Projects) takes the shortcut; otherwise the bar at the foot.
      const field = pageOwnField() ?? searchRef.current;
      if (!field) {
        return;
      }
      event.preventDefault();
      setMenu(false);
      field.focus();
    };
    document.addEventListener("keydown", focus);
    return () => document.removeEventListener("keydown", focus);
  }, [ownChrome]);

  if (ownChrome) {
    return (
      <div className={styles["shell"]} data-chrome="top">
        <PublicShellNav />
        <div className={styles["body"]}>{children}</div>
      </div>
    );
  }

  const current = (place: ShellPlace) => isShellPlaceCurrent(place, pathname);
  return (
    <div className={styles["shell"]} data-chrome="side">
      <a href="#main-content" className={styles["skip"]}>
        Skip to content
      </a>
      <aside className={cn(styles["side"], "print:hidden")} data-public-sidebar>
        <div className={styles["head"]}>
          <Link
            href={home}
            aria-label="Buffalo Projects home"
            className={styles["brand"]}
          >
            <BuffaloProjectsMark />
            <span className={styles["word"]}>Buffalo Projects</span>
          </Link>
        </div>
        <nav aria-label="Main navigation" className={styles["places"]}>
          <PlaceList places={places} current={current} counts={counts} />
        </nav>
        <div className={styles["foot"]}>
          <Account row />
        </div>
      </aside>

      <header className={cn(styles["bar"], "print:hidden")} data-public-bar>
        <Link
          href={home}
          aria-label="Buffalo Projects home"
          className={styles["brand"]}
        >
          <BuffaloProjectsMark />
          <span className={styles["barWord"]}>Buffalo Projects</span>
        </Link>
        <div className={styles["barEnd"]}>
          <Account />
          <Button
            variant="ghost"
            size="content"
            data-shell-control
            aria-label="Menu"
            aria-haspopup="dialog"
            aria-expanded={menu}
            onClick={() => setMenu(true)}
          >
            <Menu size={20} aria-hidden />
          </Button>
        </div>
      </header>

      <div className={styles["body"]}>
        {children}
        {search ? (
          <Suspense fallback={null}>
            <PublicShellSearch ref={searchRef} search={search} />
          </Suspense>
        ) : null}
      </div>

      {/* Sheets mount inside the nearest [data-instrument]. */}
      <div data-instrument="" className={styles["overlays"]}>
        {menu ? (
          <Sheet title="Menu" onClose={() => setMenu(false)}>
            <nav aria-label="Main navigation" className={styles["menu"]}>
              <PlaceList
                places={places}
                current={current}
                counts={counts}
                onNavigate={() => setMenu(false)}
              />
            </nav>
          </Sheet>
        ) : null}
      </div>
    </div>
  );
}
