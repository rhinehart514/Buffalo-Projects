"use client";

import { usePathname, useRouter } from "next/navigation";
import { Link } from "next-view-transitions";
import { useState } from "react";

import { BuffaloProjectsMark } from "./BuffaloProjectsMark";
import { FirstSpacePopover } from "./FirstSpacePopover";
import {
  isPublicNavigationCurrent,
  PUBLIC_UTILITY_LINKS,
} from "./publicNavigation";
import styles from "./PublicShellNav.module.css";

import { Button } from "@/components/ui/Button";
import { Popover } from "@/components/ui/Popover";
import { WORKSPACE_LINKS } from "@/components/workspace/navigation";
import { ArrowUpRight, ChevronDown, Settings, Users, UserRound } from "@/icons";
import { useAuthStore } from "@/stores/authStore";

/** Minimal public navigation for Buffalo Projects and its public utilities. */
export function PublicShellNav({
  position = "fixed",
  material,
}: {
  position?: "fixed" | "sticky";
  material?: "workspace";
}) {
  const pathname = usePathname();
  const router = useRouter();
  const user = useAuthStore((state) => state.user);
  const tabs = PUBLIC_UTILITY_LINKS;
  const [spaceOpen, setSpaceOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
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
                  open={spaceOpen}
                  onOpenChange={(open) => {
                    setSpaceOpen(open);
                    if (open) {
                      setAccountOpen(false);
                    }
                  }}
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
        <Popover.Root
          open={accountOpen}
          onOpenChange={(open) => {
            setAccountOpen(open);
            if (open) {
              setSpaceOpen(false);
            }
          }}
        >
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
            <ChevronDown size={14} aria-hidden />
          </Popover.Trigger>
          <Popover.Content align="end" className={styles["accountPanel"]}>
            <Popover.Title className={styles["panelTitle"]}>
              Your Buffalo Projects
            </Popover.Title>
            <Popover.Description className="sr-only">
              Your personal profile, work, and organizations.
            </Popover.Description>
            <nav
              aria-label="Your account"
              onClick={() => setAccountOpen(false)}
            >
              <div className={styles["accountGroup"]}>
                <p className={styles["groupLabel"]}>Personal</p>
                {!user && (
                  <Button
                    variant="ghost"
                    onClick={() =>
                      router.push(
                        `/signin?redirect=${encodeURIComponent(window.location.pathname + window.location.search + window.location.hash)}`,
                      )
                    }
                  >
                    Sign in
                  </Button>
                )}
                <Link href={WORKSPACE_LINKS.work.href}>
                  <UserRound size={20} aria-hidden />
                  <span>
                    <strong>Home</strong>
                    <small>Your projects and saved items</small>
                  </span>
                  <ArrowUpRight size={16} aria-hidden />
                </Link>
              </div>
              <div className={styles["accountGroup"]}>
                <p className={styles["groupLabel"]}>You manage</p>
                <Link href={WORKSPACE_LINKS.overview.href}>
                  <Users size={20} aria-hidden />
                  <span>
                    <strong>Organizations & spaces</strong>
                    <small>Manage pages, members, and access</small>
                  </span>
                  <ArrowUpRight size={16} aria-hidden />
                </Link>
              </div>
              <div className={styles["accountGroup"]}>
                <Link href="/organizations/add">
                  <Users size={20} aria-hidden />
                  <span>
                    <strong>Register your organization</strong>
                  </span>
                  <ArrowUpRight size={16} aria-hidden />
                </Link>
              </div>
              <div className={styles["accountGroup"]}>
                <Link href={`${WORKSPACE_LINKS.settings.href}#account`}>
                  <Settings size={20} aria-hidden />
                  <span>
                    <strong>Account settings</strong>
                    <small>Email and password</small>
                  </span>
                  <ArrowUpRight size={16} aria-hidden />
                </Link>
              </div>
            </nav>
          </Popover.Content>
        </Popover.Root>
      </nav>
    </header>
  );
}
