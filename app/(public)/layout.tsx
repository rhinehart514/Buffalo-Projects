import Link from "next/link";
import type { ReactNode } from "react";

export default function PublicLayout({ children }: { children: ReactNode }) {
  return (
    <div className="relative min-h-screen bg-[#09090b] text-white selection:bg-blue-400/20">
      <nav className="fixed left-0 right-0 top-0 z-50 border-b border-white/[0.06] bg-[#09090b]/90 backdrop-blur-sm">
        <div className="flex items-center justify-between px-6 md:px-12 py-5">
          <Link
            href="/"
            className="text-sm font-mono text-white/30 tracking-wider hover:text-white/50 transition-colors"
          >
            Buffalo, NY
          </Link>
          <div className="flex items-center gap-6">
            <Link
              href="/curriculum"
              className="hidden text-sm text-white/30 hover:text-white transition-colors sm:block"
            >
              Curriculum
            </Link>
            <Link
              href="/mentor"
              className="hidden text-sm text-white/30 hover:text-white transition-colors sm:block"
            >
              Mentor
            </Link>
            <Link
              href="/apply"
              className="text-sm font-medium text-white bg-blue-500 px-5 py-2 rounded-full hover:brightness-110 transition-all"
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
