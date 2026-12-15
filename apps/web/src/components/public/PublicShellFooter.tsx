"use client";

import { usePathname } from "next/navigation";

import { BuffaloProjectsMark } from "./BuffaloProjectsMark";
import { PUBLIC_FOOTER_LINKS } from "./publicNavigation";
import { useHomeHref, useShellSession } from "./useShellPlaces";

import { Link } from "@/components/common/Link";
import { EmailDoorField } from "@/emailDoor/EmailDoorField";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/stores/authStore";

const focusRing =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-live";
const linkClass = `bp-hover-link text-control text-ink-2 hover:text-ink ${focusRing}`;

/** Signed out: the door. Signed in: the way back to your work. */
function FooterAccount() {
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

// Your own screens: the site's footer is for finding Buffalo, not for work.
const SIGNED_IN_ONLY = /^\/(?:b|sources|agents|week)(?:\/|$)/u;

export function PublicShellFooter() {
  const home = useHomeHref();
  const pathname = usePathname() ?? "";
  const session = useShellSession();
  // Projects is the door signed out (crawled, so its footer stays in the
  // first paint) and your work signed in.
  if (
    SIGNED_IN_ONLY.test(pathname) ||
    (/^\/projects(?:\/|$)/u.test(pathname) && session === "in")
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
          <FooterAccount />
        </div>
        <nav aria-label="Footer" className="min-w-0">
          <ul className="grid grid-cols-2 gap-x-6 gap-y-0 sm:grid-cols-3">
            {PUBLIC_FOOTER_LINKS.map((link) => (
              <li key={link.href}>
                <Link
                  href={link.href}
                  className={cn(linkClass, "inline-flex min-h-11 items-center")}
                >
                  {link.label}
                </Link>
              </li>
            ))}
            <li>
              <a
                href="https://x.com/buffaloprojects"
                target="_blank"
                rel="noreferrer"
                className={cn(linkClass, "inline-flex min-h-11 items-center")}
              >
                Updates on X ↗
              </a>
            </li>
            <li>
              <a
                href="https://www.linkedin.com/company/buffalo-projects/"
                target="_blank"
                rel="noreferrer"
                className={cn(linkClass, "inline-flex min-h-11 items-center")}
              >
                LinkedIn ↗
              </a>
            </li>
          </ul>
        </nav>
      </div>
    </footer>
  );
}
