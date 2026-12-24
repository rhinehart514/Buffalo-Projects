"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { type Ref, useTransition } from "react";

import page from "./IndexSearch.module.css";
import { KEPT_FILTERS, type SiteSearch } from "./publicNavigation";
import styles from "./PublicShell.module.css";

import { useReportPending } from "@/components/common/navigationPending";
import { Input } from "@/components/ui/Input";
import { Key } from "@/components/ui/Key";
import { MagnifyingGlass } from "@/icons";
import { writeMapUrl } from "@/search/usePublicMapUrl";
import { MAP_PATH } from "@/search/view";

/**
 * The one search on the site, which searches the list you are on
 * (`siteSearchFor`): a field at the top of the sidebar on a wide screen
 * (`placement="side"`, Linear's frame, 2026-12-11), or the list's own
 * filter field under its figures (`placement="page"`, through
 * `IndexSearch`, the canvas's board, 12/17); on the map a phone keeps a
 * bar at the foot of the page above the tab bar (`placement="dock"`). A
 * plain GET
 * form, so it works before the page wakes up and every search is a link.
 * "/" focuses it (⌘K opens the CommandMenu). On the list it searches, it shows the search
 * already made there and keeps the chip that is on (`?show=`), so it is the
 * list's own search box too. On the map it asks in place: the address
 * takes the new `?q=` without a reload, so the map's answer and its
 * conversation stay on screen. Elsewhere, once the page is awake, a search
 * is a client move: the list on screen stays until the searched one
 * arrives, with the shell's loading signal, instead of a blank page while
 * the server reads the new list.
 */
export function PublicShellSearch({
  search,
  placement,
  ref,
}: {
  search: SiteSearch;
  placement: "side" | "dock" | "page";
  ref?: Ref<HTMLInputElement>;
}) {
  const pathname = usePathname();
  const params = useSearchParams();
  const router = useRouter();
  const [searching, startSearching] = useTransition();
  useReportPending(searching);
  // A list searched by address may be served from its `/search` or
  // `/show/…` twin (/jobs?q= is read on /jobs/search, /jobs?show=pay on
  // /jobs/show/pay), which is the same list.
  const here =
    pathname === search.action ||
    pathname === `${search.action}/search` ||
    pathname.startsWith(`${search.action}/show/`);
  const query = here ? (params.get("q") ?? "") : "";
  const hidden = new Map(Object.entries(search.hidden));
  for (const name of here ? KEPT_FILTERS : []) {
    const value = params.get(name);
    if (value) {
      hidden.set(name, value);
    }
  }
  return (
    <div
      className={
        placement === "page"
          ? page["field"]
          : styles[placement === "side" ? "searchSide" : "searchDock"]
      }
      data-site-search={placement}
    >
      <form
        role="search"
        aria-label={search.label}
        action={search.action}
        method="get"
        className={placement === "page" ? page["form"] : styles["search"]}
        aria-busy={searching || undefined}
        onSubmit={(event) => {
          event.preventDefault();
          if (pathname === MAP_PATH) {
            searchMapInPlace(event.currentTarget);
            return;
          }
          const href = searchHref(event.currentTarget, search.action);
          startSearching(() => router.push(href));
        }}
      >
        {placement === "page" ? null : (
          <MagnifyingGlass size={placement === "side" ? 16 : 20} aria-hidden />
        )}
        {[...hidden].map(([name, value]) => (
          <input key={name} type="hidden" name={name} value={value} />
        ))}
        <Input
          ref={ref}
          key={`${search.action}?${query}`}
          defaultValue={query}
          variant="surface"
          type="search"
          name="q"
          maxLength={240}
          /* On the list it searches, an empty search clears the filter. */
          required={!here}
          enterKeyHint="search"
          autoComplete="off"
          placeholder={search.placeholder}
          aria-label={search.label}
          aria-keyshortcuts="/"
          data-shell-bar={placement === "page" ? "" : undefined}
        />
        {placement === "page" ? (
          <MagnifyingGlass size={14} aria-hidden />
        ) : (
          <span className={styles["searchKey"]} aria-hidden>
            <Key>/</Key>
          </span>
        )}
      </form>
    </div>
  );
}

/** The map answers a new `?q=` in place, without a reload. */
function searchMapInPlace(form: HTMLFormElement): void {
  const field = form.elements.namedItem("q");
  const text = field instanceof HTMLInputElement ? field.value.trim() : "";
  const next = new URL(window.location.href);
  if (text) {
    next.searchParams.set("q", text);
  } else {
    next.searchParams.delete("q");
  }
  // A search looks past Saved, as it does from any page.
  next.searchParams.delete("saved");
  writeMapUrl(next, "push");
}

/** The address the form would GET, an empty search left out. */
function searchHref(form: HTMLFormElement, action: string): string {
  const params = new URLSearchParams();
  for (const [name, value] of new FormData(form)) {
    const text = value instanceof File ? "" : value.trim();
    if (text) {
      params.set(name, text);
    }
  }
  const query = params.toString();
  return query ? `${action}?${query}` : action;
}

/**
 * A list's own filter field, under its figures (the canvas's board, 12/17):
 * "Filter jobs: nurse, remote, Amherst, over $25/hr…". It searches the list
 * at `action` as the sidebar search did; add the list's path to
 * `OWN_SEARCH` in publicNavigation so the sidebar shows "Search Buffalo ⌘K"
 * there instead of a second box. "/" reaches it.
 */
export function IndexSearch({
  action,
  placeholder,
  label,
}: {
  /** The list it filters: "/jobs". */
  action: string;
  placeholder: string;
  /** Its accessible name: "Filter Buffalo jobs". */
  label: string;
}) {
  return (
    <div className={page["section"]}>
      <PublicShellSearch
        search={{ action, hidden: {}, placeholder, label }}
        placement="page"
      />
    </div>
  );
}
