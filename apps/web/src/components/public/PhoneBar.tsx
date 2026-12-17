"use client";

import { usePathname } from "next/navigation";
import type { ComponentType } from "react";

import styles from "./PhoneBar.module.css";
import { isShellPlaceCurrent, type ShellPlaceKey } from "./publicNavigation";
import { useShellPlaces } from "./useShellPlaces";

import { Link } from "@/components/common/Link";
import { Briefcase, Buildings, Calendar, CurrencyDollar } from "@/icons";
import { cn } from "@/lib/utils";

const TAB_ICONS: Partial<
  Record<
    ShellPlaceKey,
    ComponentType<{ size?: number; "aria-hidden"?: boolean }>
  >
> = {
  jobs: Briefcase,
  events: Calendar,
  organizations: Buildings,
  funding: CurrencyDollar,
};

/**
 * The phone's bottom tab bar (the canvas's PhoneBar, 12/17): Buffalo's four
 * places, Jobs, Events, Organizations and Funding, each an icon over its
 * word, the one you are in in ink. Under 1024px only; it replaced the
 * search bar at the foot of the page (12/10), and search moved to the top
 * bar's glass and each list's own filter field.
 */
export function PhoneBar() {
  // Null outside a route match (a not-found page rendered on its own).
  const pathname = usePathname() ?? "";
  const places = useShellPlaces().filter((place) => TAB_ICONS[place.key]);
  return (
    <nav
      aria-label="Buffalo"
      className={cn(styles["bar"], "print:hidden")}
      data-phone-bar
    >
      <ul>
        {places.map((place) => {
          const Icon = TAB_ICONS[place.key];
          const current = isShellPlaceCurrent(place, pathname);
          return (
            <li key={place.key}>
              <Link
                href={place.href}
                aria-current={current ? "page" : undefined}
                className={styles["tab"]}
              >
                {Icon ? <Icon size={22} aria-hidden /> : null}
                <span>{place.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
