"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { BuffaloProjectsMark } from "./BuffaloProjectsMark";
import {
  isPublicNavigationCurrent,
  PUBLIC_UTILITY_LINKS,
} from "./publicNavigation";
import styles from "./PublicShellNav.module.css";

import { Button } from "@/components/ui/Button";
import { Popover } from "@/components/ui/Popover";

/** Minimal public navigation for Buffalo Projects and its public utilities. */
export function PublicShellNav({
  position = "fixed",
  material,
}: {
  position?: "fixed" | "sticky";
  material?: "workspace";
}) {
  const pathname = usePathname();
  const tabs = PUBLIC_UTILITY_LINKS;
  return (
    <header
      data-public-utility-nav={position === "sticky" || undefined}
      data-public-shell-nav
      data-position={position}
      data-material={material}
      className={`bp-system ${styles["header"]}`}
    >
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-50 focus:rounded-control focus:border focus:border-[var(--bp-border)] focus:bg-[var(--bp-surface-raised)] focus:px-3 focus:py-2 focus:text-[var(--bp-text)]"
      >
        Skip to content
      </a>
      <nav
        aria-label={
          position === "sticky"
            ? "Buffalo Projects public tools"
            : "Main navigation"
        }
        className={styles["nav"]}
      >
        <Link
          href="/"
          data-brand-link
          aria-label="Buffalo Projects home"
          className={styles["brand"]}
        >
          <BuffaloProjectsMark className="size-7" />
          <span>Buffalo Projects</span>
        </Link>
        <div className={styles["links"]}>
          {tabs.map((tab) => {
            const current = isPublicNavigationCurrent(tab.href, pathname);
            return (
              <Link
                key={tab.href}
                href={tab.href}
                aria-current={current ? "page" : undefined}
                className={styles["link"]}
              >
                {tab.label}
              </Link>
            );
          })}
        </div>
        <Popover.Root>
          <Popover.Trigger
            render={
              <Button
                variant="ghost"
                size="content"
                className={styles["manage"]}
                aria-label="Your account"
              />
            }
          >
            You
          </Popover.Trigger>
          <Popover.Content align="end" className={styles["accountPanel"]}>
            <Popover.Title className="sr-only">Your account</Popover.Title>
            <Popover.Description className="sr-only">
              Your personal profile, work, and organizations.
            </Popover.Description>
            <nav aria-label="Your account">
              <div className={styles["accountGroup"]}>
                <Link href="/app">Your work</Link>
                <Link href="/app/profile">Your profile</Link>
              </div>
              <div className={styles["accountGroup"]}>
                <Link href="/manage">Manage organizations and spaces</Link>
                <Link href="/app/settings#account">Account settings</Link>
              </div>
            </nav>
          </Popover.Content>
        </Popover.Root>
      </nav>
    </header>
  );
}
