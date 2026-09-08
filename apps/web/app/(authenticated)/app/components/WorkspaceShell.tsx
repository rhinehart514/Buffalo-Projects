"use client";

import { usePathname } from "next/navigation";
import { Link } from "next-view-transitions";
import type { ReactNode } from "react";

import styles from "./WorkspaceShell.module.css";

import { BuffaloProjectsMark } from "@/components/public/BuffaloProjectsMark";
import { FolderOpen, Map, Settings, UserRound, Users } from "@/icons";

const navItems = [
  { href: "/app", label: "Your work", icon: FolderOpen },
  { href: "/app/profile", label: "Your profile", icon: UserRound },
] as const;

/** Personal work stays distinct from discovery and delegated management. */
export function WorkspaceShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();

  return (
    <div className={styles["shell"]}>
      <a href="#main-content" className={styles["skip"]}>
        Skip to content
      </a>
      <header className={styles["header"]}>
        <Link
          href="/"
          data-brand-link
          aria-label="Buffalo Projects home"
          className={styles["brand"]}
        >
          <BuffaloProjectsMark className="size-7" />
          <span>Buffalo Projects</span>
        </Link>

        <nav aria-label="Workspace" className={styles["navigation"]}>
          {navItems.map(({ href, label, icon: Icon }) => {
            const active =
              href === "/app"
                ? !pathname.startsWith("/app/settings") &&
                  !pathname.startsWith("/app/profile")
                : pathname.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                aria-label={label}
                aria-current={active ? "page" : undefined}
                className={styles["link"]}
              >
                <Icon size={16} strokeWidth={1.8} aria-hidden />
                <span>{label}</span>
              </Link>
            );
          })}
        </nav>
        <nav aria-label="Explore and manage" className={styles["utilities"]}>
          <Link
            href="/"
            className={styles["utility"]}
            aria-label="Explore Buffalo"
          >
            <Map size={16} aria-hidden />
            <span>Explore</span>
          </Link>
          <Link
            href="/manage"
            className={styles["utility"]}
            aria-label="Manage organizations, spaces, and groups"
          >
            <Users size={16} aria-hidden />
            <span>Manage</span>
          </Link>
          <Link
            href="/app/settings#account"
            className={styles["utility"]}
            aria-label="Account settings"
            aria-current={
              pathname.startsWith("/app/settings") ? "page" : undefined
            }
          >
            <Settings size={16} aria-hidden />
          </Link>
        </nav>
      </header>

      <main id="main-content" tabIndex={-1} className={styles["main"]}>
        {children}
      </main>
    </div>
  );
}
