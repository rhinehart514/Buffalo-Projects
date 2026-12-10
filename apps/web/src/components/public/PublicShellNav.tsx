"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";

import { BuffaloProjectsMark } from "./BuffaloProjectsMark";
import { isShellPlaceCurrent } from "./publicNavigation";
import styles from "./PublicShellNav.module.css";
import { useHomeHref, useShellPlaces } from "./useShellPlaces";
import { YouMenu, YouTrigger } from "./YouMenu";

import { Link } from "@/components/common/Link";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { BookmarkSimple, MagnifyingGlass } from "@/icons";
import { cn } from "@/lib/utils";

/**
 * Off the Map, search is a plain form into the Map's own search: `/?q=` is the
 * same link a shared Map search makes, so the Map answers it on arrival.
 */
function SiteSearch() {
  const inputRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const focus = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        inputRef.current?.focus();
      }
    };
    document.addEventListener("keydown", focus);
    return () => document.removeEventListener("keydown", focus);
  }, []);
  return (
    <form role="search" action="/" method="get">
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
      <kbd aria-hidden>⌘ K</kbd>
    </form>
  );
}

/** Off the Map, Saved opens the Map with only what you saved. */
function SavedLink() {
  return (
    <ButtonLink
      render={<Link href="/?saved=1" />}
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
 * The top bar on the Map, sign-in and the art-directed pages: brand, the
 * same places as the sidebar, search, Saved and You, always in that order. The Map passes its own live search
 * and Saved toggle into the same slots; every other page gets a search that
 * opens the Map's results and a Saved link into the Map.
 */
export function PublicShellNav({
  position = "fixed",
  search,
  saved,
}: {
  /**
   * Ignored: Builders is always a place. Kept only until every caller drops
   * it.
   */
  builders?: boolean;
  position?: "fixed" | "sticky";
  /** The Map's live search. `false` leaves search out (sign-in). */
  search?: ReactNode | false;
  /** The Map's Saved toggle with its notices. */
  saved?: ReactNode;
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
      <nav
        aria-label="Main navigation"
        className={styles["nav"]}
        data-search={search === false ? "off" : undefined}
      >
        <Link
          href={home}
          data-brand-link
          aria-label="Buffalo Projects home"
          className={styles["brand"]}
        >
          <BuffaloProjectsMark />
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
        {search === false ? null : (
          <div className={styles["search"]}>{search ?? <SiteSearch />}</div>
        )}
        <div className={styles["end"]}>
          {saved ?? <SavedLink />}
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
