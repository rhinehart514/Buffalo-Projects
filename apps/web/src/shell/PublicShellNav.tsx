"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { isShellPlaceCurrent, SAVED_PATH } from "./publicNavigation";
import styles from "./PublicShellNav.module.css";
import { useHomeHref, useShellPlaces } from "./useShellPlaces";
import { YouMenu, YouTrigger } from "./YouMenu";

import { Link } from "@/components/common/Link";
import { BuffaloProjectsMark } from "@/components/public/BuffaloProjectsMark";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { BookmarkSimple, MagnifyingGlass } from "@/icons";
import { cn } from "@/lib/utils";
import { ShipTicker } from "@/releases/whatsNew/ShipTicker";
import { MAP_PATH } from "@/search/view";

/**
 * On an art-directed page, search is a plain form into the map's search:
 * `/map?q=` is the same link a shared map search makes, so the map answers
 * it on arrival.
 */
function SiteSearch() {
  const inputRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const focus = (event: KeyboardEvent) => {
      // ⌘K opens the CommandMenu; "/" comes here, as it does in the sidebar.
      const target = event.target;
      const typing =
        target instanceof HTMLElement &&
        (target.isContentEditable ||
          ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName));
      if (
        event.key === "/" &&
        !event.metaKey &&
        !event.ctrlKey &&
        !event.altKey &&
        !typing
      ) {
        event.preventDefault();
        inputRef.current?.focus();
      }
    };
    document.addEventListener("keydown", focus);
    return () => document.removeEventListener("keydown", focus);
  }, []);
  return (
    <form role="search" action={MAP_PATH} method="get">
      <MagnifyingGlass aria-hidden />
      <Input
        ref={inputRef}
        type="search"
        name="q"
        maxLength={240}
        required
        placeholder="Search Buffalo"
        aria-label="Search Buffalo jobs, events and organizations"
        autoComplete="off"
      />
      <kbd aria-hidden>/</kbd>
    </form>
  );
}

/** What you saved, on every page. */
function SavedLink() {
  return (
    <ButtonLink
      render={<Link href={SAVED_PATH} />}
      variant="ghost"
      size="content"
      data-nav-control
    >
      <BookmarkSimple aria-hidden />
      <span>Saved</span>
    </ButtonLink>
  );
}

/**
 * The top bar on the art-directed pages (Tuesday nights, Vision, an event's
 * stage): brand, the same places as the sidebar, search, Saved and You,
 * always in that order. Search opens the Map's results.
 */
export function PublicShellNav({
  position = "fixed",
}: {
  position?: "fixed" | "sticky";
}) {
  // Null outside a route match (a not-found page rendered on its own).
  const pathname = usePathname() ?? "";
  const places = useShellPlaces();
  const home = useHomeHref();
  const [accountOpen, setAccountOpen] = useState(false);
  return (
    <header
      data-public-shell-nav
      data-position={position}
      className={cn("bp-system", styles["header"], "print:hidden")}
    >
      <a href="#main-content" className={styles["skip"]}>
        Skip to content
      </a>
      <ShipTicker />
      <nav aria-label="Main navigation" className={styles["nav"]}>
        <Link
          href={home}
          data-brand-link
          aria-label="Buffalo Projects home"
          className={styles["brand"]}
        >
          <BuffaloProjectsMark signal />
          <span className={styles["wordmark"]}>Buffalo Projects</span>
        </Link>
        <div className={styles["links"]}>
          {places.map((place) => (
            <Link
              key={place.key}
              href={place.href}
              aria-current={
                isShellPlaceCurrent(place, pathname) ? "page" : undefined
              }
              className={styles["link"]}
            >
              {place.label}
            </Link>
          ))}
        </div>
        <div className={styles["search"]}>
          <SiteSearch />
        </div>
        <div className={styles["end"]}>
          <SavedLink />
          <YouMenu
            open={accountOpen}
            onOpenChange={setAccountOpen}
            trigger={
              <Button
                variant="ghost"
                size="content"
                data-nav-control
                data-account
                aria-label="Your account"
              />
            }
          >
            <YouTrigger />
          </YouMenu>
        </div>
      </nav>
    </header>
  );
}
