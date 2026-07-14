"use client";

import { Layers, Settings } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

const navItems = [
  { href: "/app", label: "Room", icon: Layers },
  { href: "/app/settings", label: "Settings", icon: Settings },
] as const;

/** Persistent app chrome reduced to the two real destinations. */
export function WorkspaceShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();

  return (
    <div className="flex h-dvh min-h-0 flex-col bg-background text-foreground">
      <header className="flex h-14 shrink-0 items-center justify-between border-b border-border bg-surface px-4 md:px-6">
        <Link
          href="/app"
          className="focus-blue inline-flex min-h-11 items-center gap-2 rounded-control text-sm font-semibold"
        >
          <span className="grid size-7 place-items-center rounded-control bg-success/10 text-success">
            <Layers size={15} strokeWidth={2} aria-hidden />
          </span>
          Buffalo Projects
        </Link>

        <nav aria-label="Workspace" className="flex items-center gap-1">
          {navItems.map(({ href, label, icon: Icon }) => {
            const active =
              href === "/app"
                ? !pathname.startsWith("/app/settings")
                : pathname.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className={[
                  "focus-blue inline-flex min-h-11 items-center gap-2 rounded-control px-3 text-sm transition-colors",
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
