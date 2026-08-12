"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const darkFocusRing =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white";
const signalFocusRing =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#075dff]";

const LINKS = [
  { href: "/events", label: "Buffalo calendar" },
  { href: "/legal/privacy", label: "Privacy" },
  { href: "/legal/terms", label: "Terms" },
] as const;

export function PublicShellFooter() {
  const pathname = usePathname();
  const isDesignLibrary = pathname === "/" || pathname === "/design";
  const focusRing = isDesignLibrary ? signalFocusRing : darkFocusRing;
  const linkClass = `text-[13px] transition-colors ${
    isDesignLibrary
      ? "text-[#656b76] hover:text-[#090a0c]"
      : "text-white/60 hover:text-white"
  } ${focusRing}`;

  if (isDesignLibrary) {
    return null;
  }

  return (
    <footer
      className={
        isDesignLibrary
          ? "border-t border-[#bdb8ad] bg-[#f4f1e8] text-[#090a0c]"
          : "border-t border-white/20 bg-black text-white"
      }
    >
      <div
        className={`mx-auto flex flex-col gap-5 px-6 py-8 md:flex-row md:items-center md:justify-between ${
          isDesignLibrary
            ? "max-w-[1536px] md:px-16"
            : "max-w-[1180px] md:px-10"
        }`}
      >
        <Link
          href="/"
          className={`text-[13px] font-semibold tracking-tight ${
            isDesignLibrary ? "text-[#090a0c]" : "text-white"
          } ${focusRing}`}
        >
          Buffalo Projects
        </Link>
        <nav aria-label="Footer" className="flex flex-wrap gap-x-6 gap-y-2">
          {LINKS.map((link) => (
            <Link key={link.href} href={link.href} className={linkClass}>
              {link.label}
            </Link>
          ))}
          <a
            href="https://x.com/buffaloprojects"
            target="_blank"
            rel="noreferrer"
            className={linkClass}
          >
            X
          </a>
        </nav>
      </div>
    </footer>
  );
}
