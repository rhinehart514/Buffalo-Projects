"use client";

import { usePathname } from "next/navigation";
import { Link } from "next-view-transitions";
import { useState } from "react";

import { BuffaloProjectsMark } from "./BuffaloProjectsMark";
import { NextNightChip } from "./cohort/NextNightChip";
import { FirstSpacePopover } from "./FirstSpacePopover";
import {
  isPublicNavigationCurrent,
  PUBLIC_UTILITY_LINKS,
} from "./publicNavigation";
import styles from "./PublicShellNav.module.css";
import { YouMenu } from "./YouMenu";

import { Button } from "@/components/ui/Button";
import { ChevronDown } from "@/icons";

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
  // One layer open at a time: the space, the next night, or your account.
  const [active, setActive] = useState<"space" | "night" | "account" | null>(
    null,
  );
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
        className="sr-only focus:not-sr-only focus:absolute focus:left-3 focus:top-3 focus:z-50 focus:rounded-control focus:border focus:border-[var(--bp-border)] focus:bg-[var(--bp-surface-raised)] focus:px-6 focus:py-6 focus:text-[var(--bp-text)]"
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
            if (tab.label === "Our first space") {
              return (
                <FirstSpacePopover
                  key={tab.href}
                  open={active === "space"}
                  onOpenChange={(open) => setActive(open ? "space" : null)}
                  triggerClassName={styles["link"]}
                  showIcon={false}
                />
              );
            }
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
        <div className={styles["end"]}>
          <NextNightChip
            open={active === "night"}
            onOpenChange={(open) => setActive(open ? "night" : null)}
          />
          <YouMenu
            open={active === "account"}
            onOpenChange={(open) => setActive(open ? "account" : null)}
            trigger={
              <Button
                variant="ghost"
                size="content"
                className={styles["manage"]}
                aria-label="Your account"
              />
            }
          >
            You
            <ChevronDown size={14} aria-hidden />
          </YouMenu>
        </div>
      </nav>
    </header>
  );
}
