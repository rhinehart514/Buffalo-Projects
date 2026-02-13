import Link from "next/link";
import type { ReactNode } from "react";

export default function PublicLayout({ children }: { children: ReactNode }) {
  return (
    <div className="relative min-h-screen bg-black text-white">
      <nav className="fixed left-0 right-0 top-0 z-50 border-b border-white/[0.06] bg-black/90">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-4">
          <Link
            href="/"
            className="text-sm font-medium tracking-tight text-white/70 transition-colors hover:text-white"
          >
            Buffalo Projects
          </Link>
          <div className="flex items-center gap-6">
            <Link
              href="/curriculum"
              className="hidden text-sm text-white/40 transition-colors hover:text-white/60 sm:block"
            >
              Curriculum
            </Link>
            <Link
              href="/mentor"
              className="hidden text-sm text-white/40 transition-colors hover:text-white/60 sm:block"
            >
              Mentor
            </Link>
            <Link
              href="/apply"
              className="rounded-full bg-[#3B82F6] px-5 py-2 text-sm font-medium text-white transition-colors hover:bg-[#2563EB]"
            >
              Apply
            </Link>
          </div>
        </div>
      </nav>
      <main id="main-content" className="relative z-10">
        {children}
      </main>
    </div>
  );
}
