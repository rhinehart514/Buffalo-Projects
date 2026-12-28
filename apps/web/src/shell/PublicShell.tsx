"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";

import { AskBar } from "./AskBar";
import { CommandMenu, openCommandMenu } from "./CommandMenu";
import {
  siteSearchFor,
  type ShellCount,
  type ShellCounts,
} from "./publicNavigation";
import styles from "./PublicShell.module.css";
import { useHomeHref, useShellSession } from "./useShellSession";
import { YouMenu, YouTrigger } from "./YouMenu";
import { YOURS_SLOT } from "./yoursSlot";

import { Link } from "@/components/common/Link";
import { BuffaloProjectsMark } from "@/components/public/BuffaloProjectsMark";
import { Button } from "@/components/ui/Button";
import { PROJECTS_PATH } from "@/lib/pagePaths";
import { cn } from "@/lib/utils";
import { useShellYours } from "@/profile/yourProjectsStore";
import { WhatsNewHost } from "@/releases/whatsNew/WhatsNew";

export type { ShellCount, ShellCounts };

/** How many projects the top bar names before "All". */
const YOURS_SHOWN = 4;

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

/** /jobs?q= may be served from /jobs/search and /jobs?show= from /jobs/show/…. */
const isListTwin = (action: string, pathname: string) =>
  pathname === `${action}/search` || pathname.startsWith(`${action}/show/`);

/** What somebody is making, one press apart, across the top of every page. */
function YoursRow({ pathname }: { pathname: string }) {
  const yours = useShellYours();
  if (!yours?.projects.length) {
    return null;
  }
  const isHere = (path: string) =>
    pathname === path || pathname.startsWith(`${path}/`);
  const shown = yours.projects.filter(
    (project, index) => index < YOURS_SHOWN || isHere(project.path),
  );
  return (
    <ul>
      {shown.map((project) => (
        <li key={project.id}>
          <Link
            href={project.path}
            aria-current={isHere(project.path) ? "page" : undefined}
            className={styles["place"]}
          >
            <span className={styles["word"]}>{project.name}</span>
          </Link>
        </li>
      ))}
      {yours.projects.length > shown.length ? (
        <li>
          <Link href={PROJECTS_PATH} className={styles["place"]}>
            All {yours.projects.length}
          </Link>
        </li>
      ) : null}
    </ul>
  );
}

/** Who you are, at the end of the bar: your picture, or the way in. */
function Account({ signedIn }: { signedIn: boolean }) {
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
          aria-label={signedIn ? "Your account" : "Sign in"}
        />
      }
    >
      <YouTrigger avatarSize={32} />
    </YouMenu>
  );
}

/**
 * The site's one frame: a white page with one bar across the top and one box at
 * the foot. There is no menu of
 * places. The bar holds what is yours, the box takes what you want, and each
 * page says where it sits in its own trail.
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
  const session = useShellSession();
  const home = useHomeHref();
  const field = useRef<HTMLInputElement>(null);
  const found = siteSearchFor(pathname, counts);
  // Only the list itself is searched in place; its records ask anything.
  const search =
    found && (pathname === found.action || isListTwin(found.action, pathname))
      ? found
      : null;

  useEffect(() => {
    const focus = (event: KeyboardEvent) => {
      // "/" reaches the field for this page: its own (Projects' filter, a
      // list's IndexSearch), else the box at the foot. ⌘K is the
      // CommandMenu's, on every page.
      const slash =
        event.key === "/" &&
        !event.metaKey &&
        !event.ctrlKey &&
        !event.altKey &&
        !isTyping(event.target);
      if (!slash) {
        return;
      }
      event.preventDefault();
      const own = pageOwnField() ?? field.current;
      if (own) {
        own.focus();
      } else {
        openCommandMenu();
      }
    };
    document.addEventListener("keydown", focus);
    return () => document.removeEventListener("keydown", focus);
  }, []);

  return (
    <div className={styles["shell"]}>
      <a href="#main-content" className={styles["skip"]}>
        Skip to content
      </a>
      <header className={cn(styles["bar"], "print:hidden")} data-public-bar>
        <Link
          href={home}
          aria-label="Buffalo Projects home"
          className={styles["brand"]}
        >
          <BuffaloProjectsMark signal />
          <span className={styles["barWord"]}>Buffalo Projects</span>
        </Link>
        <nav aria-label="Yours" className={styles["yours"]} id={YOURS_SLOT}>
          {session === "in" ? <YoursRow pathname={pathname} /> : null}
        </nav>
        <div className={styles["barEnd"]}>
          <Account signedIn={session === "in"} />
        </div>
      </header>

      <div className={styles["body"]}>{children}</div>
      <AskBar ref={field} pathname={pathname} search={search} />
      <CommandMenu counts={counts} />
      {/* Signed in only: a visitor is never met by a pop-up. */}
      {session === "in" ? (
        // Never over an organization's page, nor the sign-in link on the way
        // there: a claim link lands its new keeper on the controls they came
        // for, and a pop-up opened a page earlier would follow them.
        <WhatsNewHost
          greet={
            !pathname.startsWith("/organizations/") &&
            !pathname.startsWith("/signin") &&
            pathname !== "/employers"
          }
        />
      ) : null}
    </div>
  );
}
