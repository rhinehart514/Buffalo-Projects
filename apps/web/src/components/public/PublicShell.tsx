"use client";

import { usePathname } from "next/navigation";
import {
  Suspense,
  useEffect,
  useRef,
  useState,
  type ComponentType,
  type ReactNode,
} from "react";

import { BuffaloProjectsMark } from "./BuffaloProjectsMark";
import { CommandMenu, openCommandMenu } from "./CommandMenu";
import { PhoneBar } from "./PhoneBar";
import {
  isShellPlaceCurrent,
  isYourPlaceCurrent,
  SAVED_PATH,
  yourPlaces,
  type YourPlace,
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
import { useYourProjectCount, YourProjectRows, YoursStrip } from "./ShellYours";
import { useHomeHref, useShellPlaces, useShellSession } from "./useShellPlaces";
import { YouMenu, YouTrigger } from "./YouMenu";

import { Link } from "@/components/common/Link";
import { Sheet } from "@/components/patterns/Sheet";
import { Button } from "@/components/ui/Button";
import { Key } from "@/components/ui/Key";
import {
  Activity,
  BookmarkSimple,
  Bot,
  Briefcase,
  Buildings,
  Calendar,
  CalendarDots,
  CurrencyDollar,
  GridFour,
  MagnifyingGlass,
  Menu,
  Plus,
} from "@/icons";
import { cn } from "@/lib/utils";
import { MAP_PATH } from "@/map/view";
import { useShellYours } from "@/profile/shellYoursStore";
import {
  SeasonHost,
  SeasonSidebarItem,
  useSeasonReplacesNew,
} from "@/releases/season/SeasonHost";
import { useAuthStore } from "@/stores/authStore";
import { SidebarShipped } from "@/whatsNew/WhatsNew";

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

export type { ShellCount, ShellCounts };

/** Whether a key press lands in something a person is typing into. */
function isTyping(target: EventTarget | null): boolean {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable ||
      ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName))
  );
}

/** A page that brings its own search field (the Projects canvas). */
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
  // Signed out, /projects is where a project starts: a plus, not a grid.
  const PlaceIcon = place.key === "projects" ? Plus : PLACE_ICONS[place.key];
  return (
    <Link
      href={place.href}
      aria-current={current ? "page" : undefined}
      className={styles["place"]}
      onClick={onNavigate}
    >
      <PlaceIcon size={16} aria-hidden />
      <span className={styles["word"]}>{place.label}</span>
      {count === undefined || count.count === 0 ? null : (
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
      href={SAVED_PATH}
      className={styles["place"]}
      data-saved-link
      onClick={onNavigate}
    >
      <BookmarkSimple size={16} aria-hidden />
      <span className={styles["word"]}>Saved</span>
    </Link>
  );
}

const YOUR_ICONS: Record<
  YourPlace["key"],
  ComponentType<{ size?: number; "aria-hidden"?: boolean }>
> = {
  week: CalendarDots,
  projects: GridFour,
  sources: Activity,
  agents: Bot,
  saved: BookmarkSimple,
  start: Plus,
};

/** One of your own places, with what is waiting on you beside it. */
function YourLink({
  place,
  current,
  onNavigate,
}: {
  place: YourPlace;
  current: boolean;
  onNavigate?: (() => void) | undefined;
}) {
  const PlaceIcon = YOUR_ICONS[place.key];
  const projectCount = useYourProjectCount();
  const count = place.key === "projects" ? projectCount : null;
  return (
    <Link
      href={place.href}
      aria-current={current ? "page" : undefined}
      className={styles["place"]}
      data-saved-link={place.key === "saved" ? "" : undefined}
      onClick={onNavigate}
    >
      <PlaceIcon size={16} aria-hidden />
      <span className={styles["word"]}>{place.label}</span>
      {count === null ? null : (
        <span className={styles["count"]}>
          {count}
          <span className="sr-only"> projects</span>
        </span>
      )}
    </Link>
  );
}

/**
 * The places as a list, in two halves (12/14): yours on top, Buffalo's under
 * their name. Signed in, yours is Your projects with each project under it,
 * then Saved; signed out, Start a project, then Saved.
 */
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
  const session = useShellSession();
  const projects = useYourProjectCount();
  const pathname = usePathname() ?? "";
  const start = places.find((place) => place.key === "projects");
  // In a project's room the project's own row is where you are.
  const inRoom = /^\/b\//u.test(pathname);
  // Until the page knows who is here, or how many projects they have, the
  // group holds its room empty: never the signed-out places, then a swap.
  if (session === "pending" || (session === "in" && projects === null)) {
    return (
      <>
        <ul aria-hidden className={styles["holding"]}>
          {[0, 1, 2].map((row) => (
            <li key={row} />
          ))}
        </ul>
        <BuffaloPlaces
          places={places}
          current={current}
          counts={counts}
          onNavigate={onNavigate}
        />
      </>
    );
  }
  return (
    <>
      <ul>
        {session === "in" ? (
          yourPlaces(projects ?? 0).map((place) => (
            <li key={place.key}>
              <YourLink
                place={place}
                current={!inRoom && isYourPlaceCurrent(place, pathname)}
                onNavigate={onNavigate}
              />
              {place.key === "projects" ? (
                <YourProjectRows pathname={pathname} onNavigate={onNavigate} />
              ) : null}
            </li>
          ))
        ) : (
          <>
            {start ? (
              <li>
                <PlaceLink
                  place={start}
                  current={current(start)}
                  onNavigate={onNavigate}
                />
              </li>
            ) : null}
            <li>
              <SavedLink onNavigate={onNavigate} />
            </li>
          </>
        )}
      </ul>
      <BuffaloPlaces
        places={places}
        current={current}
        counts={counts}
        onNavigate={onNavigate}
      />
    </>
  );
}

/** Buffalo's places, under its name: the same for everyone. */
function BuffaloPlaces({
  places,
  current,
  counts,
  onNavigate,
}: {
  places: readonly ShellPlace[];
  current: (place: ShellPlace) => boolean;
  counts: ShellCounts;
  onNavigate?: (() => void) | undefined;
}) {
  return (
    <>
      <p className={styles["group"]}>Buffalo</p>
      <ul>
        {places
          .filter((place) => place.key !== "projects")
          .map((place) => (
            <li key={place.key}>
              <PlaceLink
                place={place}
                current={current(place)}
                count={counts[place.key]}
                onNavigate={onNavigate}
              />
            </li>
          ))}
      </ul>
    </>
  );
}

/** Who you are and your four weeks: the top of the sidebar, signed in. */
function YoursCard() {
  const yours = useShellYours();
  // The days worked start with the first project; before it, just you.
  return (
    <section aria-label="Yours" className={styles["yours"]}>
      <Account row who={yours?.name ?? null} />
      {yours?.projects.length ? <YoursStrip /> : null}
    </section>
  );
}

function Account({
  row = false,
  who = null,
}: {
  row?: boolean;
  /** Your name from your Builder, when the sign-in carries none. */
  who?: string | null;
}) {
  const [open, setOpen] = useState(false);
  const displayName = useAuthStore((state) => state.user?.displayName ?? null);
  const photo = useAuthStore((state) => state.user?.photoURL ?? null);
  const name = displayName ?? who;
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
      {/* Your picture when the sign-in has one; never letters in a tile. */}
      {row && name && !photo ? null : <YouTrigger avatarSize={row ? 24 : 32} />}
      {row && name ? <span className={styles["word"]}>{name}</span> : null}
    </YouMenu>
  );
}

/**
 * The public site's frame: Linear's, as shadcn's inset sidebar. At 1024px
 * and wider a 256px sidebar holds the brand, the search, the places with
 * their counts, and
 * your avatar menu (settings, sign out) at its foot. Narrower, a compact top
 * bar opens the same places in a sheet. The one search, which searches the
 * list you are on (12/10), sits at the top of the sidebar on a wide screen
 * and at the foot of the page on a phone; a page with its own field (the
 * map, the Projects canvas) keeps that one instead. Art-directed pages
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
  const session = useShellSession();
  const hasProjects = Boolean(useYourProjectCount());
  const home = useHomeHref();
  const [menu, setMenu] = useState(false);
  const search = siteSearchFor(pathname, counts);
  const seasonReplacesNew = useSeasonReplacesNew();
  const sideSearchRef = useRef<HTMLInputElement>(null);
  const dockSearchRef = useRef<HTMLInputElement>(null);
  // The map keeps its search bar at a phone's foot; every other list has
  // its own field or the top bar's glass (the tab bar took the foot, 12/17).
  const docked = search?.action === MAP_PATH;

  useEffect(() => {
    if (ownChrome) {
      return;
    }
    const focus = (event: KeyboardEvent) => {
      // "/" reaches the field for this page: its own (Projects' filter, a
      // list's IndexSearch), else the list search in the sidebar. ⌘K is
      // the CommandMenu's, on every page.
      const slash =
        event.key === "/" &&
        !event.metaKey &&
        !event.ctrlKey &&
        !event.altKey &&
        !isTyping(event.target);
      if (!slash) {
        return;
      }
      const field =
        pageOwnField() ??
        [sideSearchRef.current, dockSearchRef.current].find(
          (input) => input?.offsetParent,
        ) ??
        sideSearchRef.current;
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
        <CommandMenu />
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
            <BuffaloProjectsMark signal />
            <span className={styles["word"]}>Buffalo Projects</span>
          </Link>
        </div>
        {/* One search, in one place on every page: the list you are on,
            or, where there is none, the ⌘K menu that searches them all. */}
        {search ? (
          <Suspense fallback={<SearchOpener />}>
            <PublicShellSearch
              ref={sideSearchRef}
              search={search}
              placement="side"
            />
          </Suspense>
        ) : (
          <SearchOpener />
        )}
        {session === "in" ? <YoursCard /> : null}
        <nav aria-label="Main navigation" className={styles["places"]}>
          <PlaceList places={places} current={current} counts={counts} />
        </nav>
        {session === "in" ? (
          <SidebarShipped
            extra={<SeasonSidebarItem />}
            hideNew={seasonReplacesNew}
          />
        ) : null}
        {session === "out" ? (
          <div className={styles["foot"]}>
            <SignInCard />
          </div>
        ) : null}
      </aside>

      <header className={cn(styles["bar"], "print:hidden")} data-public-bar>
        <Link
          href={home}
          aria-label="Buffalo Projects home"
          className={styles["brand"]}
        >
          <BuffaloProjectsMark signal />
          <span className={styles["barWord"]}>Buffalo Projects</span>
        </Link>
        <div className={styles["barEnd"]}>
          <Button
            variant="ghost"
            size="content"
            data-shell-control
            aria-label="Search Buffalo"
            aria-haspopup="dialog"
            onClick={openCommandMenu}
          >
            <MagnifyingGlass size={20} aria-hidden />
          </Button>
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
        {search && docked ? (
          <Suspense fallback={null}>
            <PublicShellSearch
              ref={dockSearchRef}
              search={search}
              placement="dock"
            />
          </Suspense>
        ) : null}
      </div>
      <PhoneBar />

      {/* Sheets mount inside the nearest [data-instrument]. */}
      <div data-instrument="" className={styles["overlays"]}>
        {menu ? (
          <Sheet title="Menu" onClose={() => setMenu(false)}>
            {session === "in" && hasProjects ? (
              <div className={styles["menuYours"]}>
                <YoursStrip />
              </div>
            ) : null}
            <nav aria-label="Main navigation" className={styles["menu"]}>
              <PlaceList
                places={places}
                current={current}
                counts={counts}
                onNavigate={() => setMenu(false)}
              />
            </nav>
            {session === "out" ? (
              <div className={styles["menuFoot"]}>
                <SignInCard />
              </div>
            ) : null}
            {session === "in" ? (
              <SidebarShipped
                extra={<SeasonSidebarItem />}
                hideNew={seasonReplacesNew}
              />
            ) : null}
          </Sheet>
        ) : null}
      </div>
      <CommandMenu />
      {/* Signed out, the card is offered once, on home and Projects only:
          a job or event opened from search is never behind a pop-up. */}
      {session === "in" ? (
        // Never over an organization's page, nor the sign-in link on the way
        // there: a claim link lands its new keeper on the controls they came
        // for, and a pop-up opened a page earlier would follow them.
        <SeasonHost
          greet={
            !pathname.startsWith("/organizations/") &&
            !pathname.startsWith("/signin") &&
            pathname !== "/employers"
          }
        />
      ) : session === "out" ? (
        <SeasonHost
          visitor
          greet={pathname === "/" || pathname === "/projects"}
        />
      ) : null}
    </div>
  );
}

/**
 * Signed out, the sidebar's foot (the canvas's visitor sidebar, 12/17):
 * why to sign in, in one line, and Sign in, which opens the same door as
 * the You menu.
 */
function SignInCard() {
  const [open, setOpen] = useState(false);
  return (
    <section aria-label="Sign in" className={styles["signIn"]}>
      <p>Sign in to start a project and add what it needs.</p>
      <YouMenu
        open={open}
        onOpenChange={setOpen}
        trigger={<Button variant="secondary" size="sm" data-account />}
      >
        Sign in
      </YouMenu>
    </section>
  );
}

/** The sidebar's search where the page has no list of its own: it opens ⌘K. */
function SearchOpener() {
  return (
    <div className={styles["searchSide"]} data-site-search="side">
      <Button
        variant="surface"
        size="content"
        className={cn(styles["search"], styles["searchOpen"])}
        aria-keyshortcuts="Meta+K"
        aria-haspopup="dialog"
        onClick={openCommandMenu}
      >
        <MagnifyingGlass size={16} aria-hidden />
        <span className={styles["searchWord"]}>Search Buffalo</span>
        <span className={styles["searchKey"]} aria-hidden>
          <Key>⌘K</Key>
        </span>
      </Button>
    </div>
  );
}
