"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

import { BuffaloProjectsMark } from "@/components/public/BuffaloProjectsMark";
import { FolderOpen, Map, Settings, UserRound } from "@/icons";

const navItems = [
  { href: "/", label: "Map", icon: Map },
  { href: "/app", label: "Your work", icon: FolderOpen },
  { href: "/app/profile", label: "Your profile", icon: UserRound },
  { href: "/app/settings", label: "Settings", icon: Settings },
] as const;

/** Persistent app chrome reduced to the two real destinations. */
export function WorkspaceShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();

  return (
    <div className="flex h-dvh min-h-0 flex-col bg-background font-sans text-foreground">
      <header className="flex h-14 shrink-0 items-center justify-between gap-3 border-b border-border bg-surface px-4 md:px-6">
        <Link
          href="/"
          data-brand-link
          aria-label="Buffalo Projects home"
          className="focus-blue inline-flex min-h-11 items-center gap-2 rounded-control text-sm font-semibold"
        >
          <BuffaloProjectsMark className="size-7" />
          <span className="hidden sm:inline">Buffalo Projects</span>
        </Link>

        <nav
          aria-label="Workspace"
          className="scrollbar-hide flex min-w-0 items-center gap-1 overflow-x-auto"
        >
          {navItems.map(({ href, label, icon: Icon }) => {
            const active =
              href === "/"
                ? false
                : href === "/app"
                  ? !pathname.startsWith("/app/settings") &&
                    !pathname.startsWith("/app/profile")
                  : pathname.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                aria-label={label}
                aria-current={active ? "page" : undefined}
                className={[
                  "bp-hover-control focus-blue inline-flex min-h-11 shrink-0 items-center gap-2 rounded-control px-3 text-sm",
                  active
                    ? "bg-muted text-foreground"
                    : "text-foreground-secondary hover:bg-muted/60 hover:text-foreground",
                ].join(" ")}
              >
                <Icon size={16} strokeWidth={1.8} aria-hidden />
                <span className="hidden sm:inline">{label}</span>
              </Link>
            );
          })}
        </nav>
      </header>

      <main
        id="main-content"
        className="min-h-0 min-w-0 flex-1 overflow-hidden"
      >
        {children}
      </main>
    </div>
  );
}
