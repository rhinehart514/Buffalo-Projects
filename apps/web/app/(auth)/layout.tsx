import Link from "next/link";
import type { ReactNode } from "react";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="relative min-h-screen bg-background text-foreground selection:bg-primary/20">
      <header className="fixed left-0 right-0 top-0 z-50 border-b border-glass-border/50 bg-surface-elevated/80 backdrop-blur-md">
        <nav
          aria-label="Authentication navigation"
          className="flex items-center justify-between px-6 py-3 md:px-10"
        >
          <Link
            href="/"
            className="text-sm font-mono tracking-wider text-foreground-secondary transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/45 focus-visible:ring-offset-2 focus-visible:ring-offset-background"
          >
            Buffalo
          </Link>
          <div className="flex items-center gap-4">
            <Link
              href="/how-it-works"
              className="hidden text-sm text-foreground-secondary transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/45 focus-visible:ring-offset-2 focus-visible:ring-offset-background sm:inline"
            >
              How it works
            </Link>
            <Link
              href="/signin"
              className="text-sm text-foreground-secondary transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/45 focus-visible:ring-offset-2 focus-visible:ring-offset-background"
            >
              Sign in
            </Link>
            <Link
              href="/join"
              className="rounded-full bg-foreground px-4 py-2 text-sm font-semibold text-background shadow-sm transition-[background-color,opacity,transform] hover:bg-foreground/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/45 focus-visible:ring-offset-2 focus-visible:ring-offset-background"
            >
              Drop a project
            </Link>
          </div>
        </nav>
      </header>
      <main id="main-content" className="relative z-10">
        {children}
      </main>
    </div>
  );
}
