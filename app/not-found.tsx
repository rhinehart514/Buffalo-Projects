import { MapPin } from "lucide-react";
import Link from "next/link";

export const dynamic = "force-dynamic";

/**
 * 404 Not Found page.
 * Spec: PAGES.md §3.9 — FocusShell, default microcopy variant.
 */
export default function NotFound() {
  return (
    <main
      role="main"
      className="relative flex min-h-screen items-center justify-center overflow-hidden bg-glass-fill px-5 py-12"
    >
      <div
        aria-hidden
        className="pointer-events-none absolute left-1/2 top-1/2 h-[500px] w-[500px] -translate-x-1/2 -translate-y-1/2 rounded-full"
        style={{
          background:
            "radial-gradient(circle, rgba(59,130,246,0.18) 0%, transparent 70%)",
          opacity: 0.35,
        }}
      />

      <div className="relative w-full max-w-[440px]">
        <div className="rounded-[20px] border border-glass-border bg-glass-fill p-8 text-center shadow-[0_8px_40px_rgba(0,0,0,0.2),inset_0_1px_0_rgba(255,255,255,0.03)] backdrop-blur-surface">
          <MapPin
            aria-hidden
            className="mx-auto h-6 w-6 text-foreground-secondary"
            strokeWidth={1.5}
          />
          <p className="mt-3 text-4xl font-bold text-foreground-secondary">
            404
          </p>
          <h1 className="mt-3 text-lg font-semibold text-foreground">
            That page doesn&apos;t exist.
          </h1>
          <p className="mt-2 text-sm text-foreground-secondary">
            It may have moved, or the link might be wrong.
          </p>

          <div className="mt-6 flex flex-col gap-3">
            <Link
              href="/"
              className="inline-flex h-10 items-center justify-center rounded-xl bg-white px-5 text-sm font-medium text-black transition-colors hover:bg-white/90"
            >
              Go home
            </Link>
            <Link
              href="/opportunities"
              className="inline-flex h-10 items-center justify-center rounded-xl text-sm font-medium text-foreground-secondary transition-colors hover:text-foreground"
            >
              Browse project pages
            </Link>
          </div>
        </div>

        <p className="mt-4 text-center text-xs text-foreground-secondary">
          Buffalo Projects
        </p>
      </div>
    </main>
  );
}
