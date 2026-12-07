"use client";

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

import { Link } from "@/components/common/Link";
import { Sheet } from "@/components/patterns/Sheet";
import { Button } from "@/components/ui/Button";
import { Key } from "@/components/ui/Key";
import {
  Briefcase,
  Buildings,
  Calendar,
  CaretUpDown,
  FileText,
  Folder,
  MagnifyingGlass,
  Menu,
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
  events: Calendar,
  builders: Users,
  organizations: Buildings,
  reports: FileText,
  projects: Folder,
  team: UserCheck,
  sources: Rss,
  settings: Settings,
};

/** How many of each place's records are open now, beside its name. */
export type ShellCounts = Partial<Record<ShellPlaceKey, number>>;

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
  count,
  onNavigate,
}: {
  place: ShellPlace;
  current: boolean;
  count?: number | undefined;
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
        <span className={styles["count"]}>{count.toLocaleString("en-US")}</span>
      )}
    </Link>
  );
}

/** The places as a list, then a signed-in builder's own under "Yours". */
function PlaceList({
  places,
  yours,
  current,
  counts,
  onNavigate,
}: {
  places: readonly ShellPlace[];
  yours: readonly ShellPlace[];
  current: (place: ShellPlace) => boolean;
  counts: ShellCounts;
  onNavigate?: () => void;
}) {
  const yoursId = useId();
  const item = (place: ShellPlace) => (
    <li key={place.key}>
      <PlaceLink
        place={place}
        current={current(place)}
        count={counts[place.key]}
        onNavigate={onNavigate}
      />
    </li>
  );
  return (
    <>
      <ul>{places.map(item)}</ul>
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

function JumpTrigger({ onOpen }: { onOpen: () => void }) {
  const shortcut = useShortcutLabel();
  return (
    <Button
      variant="ghost"
      size="content"
      className={styles["jump"]}
      aria-label="Search Buffalo"
      aria-keyshortcuts="Meta+K Control+K"
      data-shell-control
      onClick={onOpen}
    >
      <MagnifyingGlass size={14} aria-hidden />
      <span className={styles["word"]}>Jump to…</span>
      <Key>{shortcut}</Key>
    </Button>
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
 * wider a 232px sidebar holds the brand, Jump to (Cmd/Ctrl+K), the places
 * with their counts, and your account at its foot. Narrower, a compact top
 * bar opens the same places in a sheet. Art-directed pages keep the top bar.
 */
export function PublicShell({
  builders,
  counts = {},
  children,
}: {
  /** Builder pages are public (PUBLIC_PROFILES_OPEN), so Builders is a place. */
  builders: boolean;
  /** Open records per place, from the published snapshots. */
  counts?: ShellCounts;
  children: ReactNode;
}) {
  // Null outside a route match (a not-found page rendered on its own).
  const pathname = usePathname() ?? "";
  const ownChrome = keepsOwnChrome(pathname);
  const signedIn = useAuthStore((state) => state.user !== null);
  const places = shellPlaces({ builders });
  const yours = signedIn ? YOUR_PLACES : [];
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
    <div className={styles["shell"]} data-chrome="side">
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
        </div>
        <JumpTrigger onOpen={() => setPalette(true)} />
        <nav aria-label="Main navigation" className={styles["places"]}>
          <PlaceList
            places={places}
            yours={yours}
            current={current}
            counts={counts}
          />
        </nav>
        <div className={styles["foot"]}>
          <Account row />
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
