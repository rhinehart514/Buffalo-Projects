"use client";

import { usePathname } from "next/navigation";

import { PUBLIC_FOOTER_GROUPS } from "./publicNavigation";
import { useHomeHref, useShellSession } from "./useShellPlaces";

import { Link } from "@/components/common/Link";
import { BuffaloProjectsMark } from "@/components/public/BuffaloProjectsMark";
import { EmailDoorField } from "@/emailDoor/EmailDoorField";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/stores/authStore";

const focusRing =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-live";
const linkClass = `bp-hover-link text-control text-ink-2 hover:text-ink ${focusRing}`;

/** A footer row: tight under a pointer, 44 high under a finger. */
const rowClass = cn(
  linkClass,
  "inline-flex min-h-8 items-center pointer-coarse:min-h-11",
);

/** Where else we post, after About's own pages. */
const ELSEWHERE = [
  { href: "https://x.com/buffaloprojects", label: "Updates on X" },
  {
    href: "https://www.linkedin.com/company/buffalo-projects/",
    label: "LinkedIn",
  },
] as const;

/** Signed out: the door. Signed in: the way back to your work. */
function FooterAccount({ pathname }: { readonly pathname: string }) {
  const user = useAuthStore((state) => state.user);
  const initialized = useAuthStore((state) => state.initialized);
  // The header's You button starts auth once the page is idle.
  if (!initialized) {
    return null;
  }
  if (user) {
    return (
      <Link
        href="/projects"
        className={cn(linkClass, "inline-flex min-h-11 w-fit items-center")}
      >
        Your projects →
      </Link>
    );
  }
  if (ASKS_FOR_EMAIL.test(pathname)) {
    return null;
  }
  return (
    <div className="grid max-w-88 gap-2">
      <p className="text-control leading-body text-ink-2">
        Save jobs and events, and keep your projects. One emailed link, no
        password.
      </p>
      <EmailDoorField actionLabel="Continue with email" />
    </div>
  );
}

/** Forms that ask for an email of their own: one box on screen, not two. */
const ASKS_FOR_EMAIL =
  /^\/(?:employers|organizations\/add|organizations\/[^/]+\/claim)(?:\/|$)/u;

// Your own screens: the site's footer is for finding Buffalo, not for work.
const SIGNED_IN_ONLY = /^\/(?:b|agents)(?:\/|$)/u;
/** The door signed out, your own work signed in. */
const YOURS_SIGNED_IN = /^\/(?:projects|saved)(?:\/|$)/u;

export function PublicShellFooter() {
  const home = useHomeHref();
  const pathname = usePathname() ?? "";
  const session = useShellSession();
  // Projects is crawled signed out, so its footer stays in the first paint.
  if (
    SIGNED_IN_ONLY.test(pathname) ||
    (YOURS_SIGNED_IN.test(pathname) && session === "in")
  ) {
    return null;
  }
  return (
    <footer
      data-public-shell-footer
      className="bp-system bg-canvas text-ink print:hidden"
    >
      <div className="mx-auto grid max-w-295 gap-8 px-6 py-6 sm:px-6 md:grid-cols-[minmax(12rem,0.7fr)_minmax(0,1.3fr)] md:items-start md:py-6">
        <div className="grid content-start gap-3">
          <Link
            href={home}
            data-brand-link
            className={cn(
              "inline-flex min-h-11 w-fit items-center gap-3 rounded-control text-body font-medium tracking-display text-ink",
              focusRing,
            )}
          >
            <BuffaloProjectsMark className="size-8" />
            <span>Buffalo Projects</span>
          </Link>
          <FooterAccount pathname={pathname} />
        </div>
        <nav aria-label="Footer" className="min-w-0">
          <div className="grid grid-cols-2 gap-x-6 gap-y-6 sm:grid-cols-3">
            {PUBLIC_FOOTER_GROUPS.map((group) => (
              // On a phone the odd group out runs across both columns.
              <section
                key={group.name}
                aria-label={group.name}
                className="max-sm:last:col-span-2 max-sm:last:[&_ul]:columns-2 max-sm:last:[&_ul]:gap-x-6"
              >
                <h2 className="font-sans text-control font-medium text-ink">
                  {group.name}
                </h2>
                <ul className="mt-1">
                  {group.links.map((link) => (
                    <li key={link.href}>
                      <Link href={link.href} className={rowClass}>
                        {link.label}
                      </Link>
                    </li>
                  ))}
                  {group.name === "About"
                    ? ELSEWHERE.map((link) => (
                        <li key={link.href}>
                          <a
                            href={link.href}
                            target="_blank"
                            rel="noreferrer"
                            className={rowClass}
                          >
                            {link.label} ↗
                          </a>
                        </li>
                      ))
                    : null}
                </ul>
              </section>
            ))}
          </div>
        </nav>
      </div>
    </footer>
  );
}
