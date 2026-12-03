"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  useEffect,
  useId,
  useState,
  useSyncExternalStore,
  type ComponentType,
  type ReactNode,
} from "react";

import { BuffaloProjectsMark } from "./BuffaloProjectsMark";
import { CommandPalette } from "./CommandPalette";
import {
  isShellPlaceCurrent,
  keepsOwnChrome,
  shellPlaces,
  YOUR_PLACES,
  type ShellPlace,
  type ShellPlaceKey,
} from "./publicNavigation";
import styles from "./PublicShell.module.css";
import { PublicShellNav } from "./PublicShellNav";
import { YouMenu, YouTrigger } from "./YouMenu";

import { Sheet } from "@/components/patterns/Sheet";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Key } from "@/components/ui/Key";
import { Tooltip } from "@/components/ui/Tooltip";
import {
  BookmarkSimple,
  Briefcase,
  Buildings,
  CalendarDots,
  FileText,
  FolderOpen,
  MagnifyingGlass,
  Menu,
  PanelRightOpen,
  Rss,
  Settings,
  UserCheck,
  Users,
} from "@/icons";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/stores/authStore";

const PLACE_ICONS: Record<
  ShellPlaceKey,
  ComponentType<{ size?: number; "aria-hidden"?: boolean }>
> = {
  jobs: Briefcase,
  events: CalendarDots,
  organizations: Buildings,
  builders: Users,
  reports: FileText,
  projects: FolderOpen,
  team: UserCheck,
  sources: Rss,
  settings: Settings,
};

// ── The rail choice, remembered per browser ─────────────────────────────

export const SIDEBAR_STORAGE_KEY = "bp:sidebar";
const railListeners = new Set<() => void>();
// Where the choice lives when storage is blocked: it lasts the visit.
let railInMemory = false;

function readRail(): boolean {
  try {
    return window.localStorage.getItem(SIDEBAR_STORAGE_KEY) === "rail";
  } catch {
    return railInMemory;
  }
}

function writeRail(rail: boolean) {
  railInMemory = rail;
  // The root layout's first script sets this before paint from the same key,
  // so a folded sidebar is folded on the first frame instead of after
  // hydration (which slid every page 192px left).
  if (rail) {
    document.documentElement.setAttribute("data-sidebar", "rail");
  } else {
    document.documentElement.removeAttribute("data-sidebar");
  }
  try {
    if (rail) {
      window.localStorage.setItem(SIDEBAR_STORAGE_KEY, "rail");
    } else {
      window.localStorage.removeItem(SIDEBAR_STORAGE_KEY);
    }
  } catch {
    // Storage is blocked (a private window): readRail falls back to memory.
    railInMemory = rail;
  }
  for (const listener of railListeners) {
    listener();
  }
}

function subscribeRail(listener: () => void) {
  railListeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    railListeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

/** Whether the sidebar is folded to its icon rail; expanded on the server. */
function useRail(): [boolean, (rail: boolean) => void] {
  const rail = useSyncExternalStore(subscribeRail, readRail, () => false);
  return [rail, writeRail];
}

// ── The shortcut's name on this keyboard ───────────────────────────────

function subscribeNothing() {
  return () => undefined;
}

function isApple(): boolean {
  return /Mac|iPhone|iPad/u.test(window.navigator.platform);
}

function useShortcutLabel(): string {
  const apple = useSyncExternalStore(subscribeNothing, isApple, () => true);
  return apple ? "⌘K" : "Ctrl K";
}

// ── Parts ──────────────────────────────────────────────────────────────

function PlaceLink({
  place,
  current,
  rail,
  onNavigate,
}: {
  place: ShellPlace;
  current: boolean;
  rail: boolean;
  onNavigate?: () => void;
}) {
  const PlaceIcon = PLACE_ICONS[place.key];
  return (
    <Tooltip label={place.label} side="right" disabled={!rail}>
      <Link
        href={place.href}
        aria-current={current ? "page" : undefined}
        className={styles["place"]}
        onClick={onNavigate}
      >
        <PlaceIcon size={18} aria-hidden />
        <span className={styles["word"]}>{place.label}</span>
      </Link>
    </Tooltip>
  );
}

/** The places as a list, then a signed-in builder's own under "Yours". */
function PlaceList({
  places,
  yours,
  current,
  rail,
  onNavigate,
  children,
}: {
  places: readonly ShellPlace[];
  yours: readonly ShellPlace[];
  current: (place: ShellPlace) => boolean;
  rail: boolean;
  onNavigate?: () => void;
  children?: ReactNode;
}) {
  const yoursId = useId();
  const item = (place: ShellPlace) => (
    <li key={place.key}>
      <PlaceLink
        place={place}
        current={current(place)}
        rail={rail}
        onNavigate={onNavigate}
      />
    </li>
  );
  return (
    <>
      <ul>
        {places.map(item)}
        {children}
      </ul>
      {yours.length > 0 ? (
        <div
          role="group"
          aria-labelledby={yoursId}
          className="mt-4 border-t border-line pt-3"
        >
          <p
            id={yoursId}
            className={cn(
              styles["word"],
              "px-2 pb-1 text-micro text-ink-3 uppercase",
            )}
          >
            Yours
          </p>
          <ul>{yours.map(item)}</ul>
        </div>
      ) : null}
    </>
  );
}

function SearchTrigger({
  rail,
  onOpen,
}: {
  rail: boolean;
  onOpen: () => void;
}) {
  const shortcut = useShortcutLabel();
  return (
    <Tooltip label={`Search ${shortcut}`} side="right" disabled={!rail}>
      <Button
        variant="ghost"
        size="content"
        className={styles["search"]}
        aria-label="Search Buffalo"
        aria-keyshortcuts="Meta+K Control+K"
        data-shell-control
        onClick={onOpen}
      >
        <MagnifyingGlass size={18} aria-hidden />
        <span className={styles["word"]}>Search</span>
        <span className={styles["word"]}>
          <Key>{shortcut}</Key>
        </span>
      </Button>
    </Tooltip>
  );
}

function Account() {
  const [open, setOpen] = useState(false);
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
      <YouTrigger />
    </YouMenu>
  );
}

function SavedLink({ rail }: { rail: boolean }) {
  return (
    <Tooltip label="Saved" side="right" disabled={!rail}>
      <ButtonLink
        render={<Link href="/?saved=1" />}
        variant="ghost"
        size="content"
        data-shell-control
        aria-label="Saved"
      >
        <BookmarkSimple size={18} aria-hidden />
        <span className={styles["word"]}>Saved</span>
      </ButtonLink>
    </Tooltip>
  );
}

/**
 * The public site's frame. At 1024px and wider a left sidebar holds the
 * brand, search (Cmd/Ctrl+K), the places and your account, and folds to a
 * 48px icon rail that this browser remembers. Narrower, a compact top bar
 * opens the same places in a sheet. Art-directed pages keep the top bar.
 */
export function PublicShell({
  builders,
  children,
}: {
  /** Builder pages are public (PUBLIC_PROFILES_OPEN), so Builders is a place. */
  builders: boolean;
  children: ReactNode;
}) {
  // Null outside a route match (a not-found page rendered on its own).
  const pathname = usePathname() ?? "";
  const ownChrome = keepsOwnChrome(pathname);
  const signedIn = useAuthStore((state) => state.user !== null);
  const places = shellPlaces({ builders });
  const yours = signedIn ? YOUR_PLACES : [];
  const [rail, setRail] = useRail();
  const [palette, setPalette] = useState(false);
  const [menu, setMenu] = useState(false);

  useEffect(() => {
    if (ownChrome) {
      return;
    }
    const toggle = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setMenu(false);
        setPalette((open) => !open);
      }
    };
    document.addEventListener("keydown", toggle);
    return () => document.removeEventListener("keydown", toggle);
  }, [ownChrome]);

  if (ownChrome) {
    return (
      <div className={styles["shell"]} data-chrome="top">
        <PublicShellNav builders={builders} />
        <div className={styles["body"]}>{children}</div>
      </div>
    );
  }

  const current = (place: ShellPlace) => isShellPlaceCurrent(place, pathname);
  return (
    <div
      className={styles["shell"]}
      data-chrome="side"
      data-rail={rail || undefined}
    >
      <a href="#main-content" className={styles["skip"]}>
        Skip to content
      </a>
      <aside className={cn(styles["side"], "print:hidden")} data-public-sidebar>
        <div className={styles["head"]}>
          <Link
            href="/"
            aria-label="Buffalo Projects home"
            className={styles["brand"]}
          >
            <BuffaloProjectsMark />
            <span className={styles["word"]}>Buffalo Projects</span>
          </Link>
          <Tooltip
            label={rail ? "Expand sidebar" : "Collapse sidebar"}
            side="right"
          >
            <Button
              variant="ghost"
              size="content"
              data-shell-control
              data-fold
              aria-label={rail ? "Expand sidebar" : "Collapse sidebar"}
              aria-expanded={!rail}
              onClick={() => setRail(!rail)}
            >
              <PanelRightOpen size={18} aria-hidden />
            </Button>
          </Tooltip>
        </div>
        <SearchTrigger rail={rail} onOpen={() => setPalette(true)} />
        <nav aria-label="Main navigation" className={styles["places"]}>
          <PlaceList
            places={places}
            yours={yours}
            current={current}
            rail={rail}
          />
        </nav>
        <div className={styles["foot"]}>
          <SavedLink rail={rail} />
          <Account />
        </div>
      </aside>

      <header className={cn(styles["bar"], "print:hidden")} data-public-bar>
        <Link
          href="/"
          aria-label="Buffalo Projects home"
          className={styles["brand"]}
        >
          <BuffaloProjectsMark />
          <span>Buffalo Projects</span>
        </Link>
        <div className={styles["barEnd"]}>
          <Button
            variant="ghost"
            size="content"
            data-shell-control
            aria-label="Search Buffalo"
            onClick={() => setPalette(true)}
          >
            <MagnifyingGlass size={20} aria-hidden />
          </Button>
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

      <div className={styles["body"]}>{children}</div>

      {/* Sheets mount inside the nearest [data-instrument]. */}
      <div data-instrument="" className={styles["overlays"]}>
        {palette ? (
          <CommandPalette
            places={[...places, ...yours]}
            onClose={() => setPalette(false)}
          />
        ) : null}
        {menu ? (
          <Sheet title="Menu" onClose={() => setMenu(false)}>
            <nav aria-label="Main navigation" className={styles["menu"]}>
              <PlaceList
                places={places}
                yours={yours}
                current={current}
                rail={false}
                onNavigate={() => setMenu(false)}
              >
                <li>
                  <Link
                    href="/?saved=1"
                    className={styles["place"]}
                    onClick={() => setMenu(false)}
                  >
                    <BookmarkSimple size={18} aria-hidden />
                    <span className={styles["word"]}>Saved</span>
                  </Link>
                </li>
              </PlaceList>
            </nav>
          </Sheet>
        ) : null}
      </div>
    </div>
  );
}
