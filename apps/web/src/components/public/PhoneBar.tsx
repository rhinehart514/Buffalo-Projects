"use client";

import { usePathname } from "next/navigation";
import type { ComponentType } from "react";

import styles from "./PhoneBar.module.css";
import {
  isShellPlaceCurrent,
  type ShellPlace,
  type ShellPlaceKey,
} from "./publicNavigation";
import { useYourProjectCount } from "./ShellYours";
import { useShellPlaces, useShellSession } from "./useShellPlaces";

import { Link } from "@/components/common/Link";
import {
  Briefcase,
  Buildings,
  Calendar,
  CurrencyDollar,
  GridFour,
  Plus,
} from "@/icons";
import { cn } from "@/lib/utils";

type TabIcon = ComponentType<{ size?: number; "aria-hidden"?: boolean }>;

const TAB_ICONS: Record<ShellPlaceKey, TabIcon> = {
  projects: GridFour,
  jobs: Briefcase,
  events: Calendar,
  organizations: Buildings,
  funding: CurrencyDollar,
};

function Tab({
  place,
  label = place.label,
  icon: Icon = TAB_ICONS[place.key],
  pathname,
}: {
  place: ShellPlace;
  label?: string;
  icon?: TabIcon;
  pathname: string;
}) {
  return (
    <li>
      <Link
        href={place.href}
        aria-current={isShellPlaceCurrent(place, pathname) ? "page" : undefined}
        className={styles["tab"]}
      >
        <Icon size={22} aria-hidden />
        <span>{label}</span>
      </Link>
    </li>
  );
}

/** Yours: Projects, or Start until there is one. */
function ProjectsTab({
  place,
  pathname,
}: {
  place: ShellPlace;
  pathname: string;
}) {
  const session = useShellSession();
  const projects = useYourProjectCount();
  if (session === "pending") {
    // Its room, empty, until the page knows who is here.
    return <li aria-hidden />;
  }
  return session === "in" && projects !== 0 ? (
    <Tab place={place} label="Projects" pathname={pathname} />
  ) : (
    <Tab place={place} label="Start" icon={Plus} pathname={pathname} />
  );
}

/**
 * The phone's bottom tab bar: yours first, as in the sidebar (12/21), then
 * Buffalo's four places, each an icon over its word, the one you are in in
 * ink. Under 1024px only; search is the top bar's glass and each list's own
 * filter field.
 */
export function PhoneBar() {
  // Null outside a route match (a not-found page rendered on its own).
  const pathname = usePathname() ?? "";
  const places = useShellPlaces();
  const projects = places.find((place) => place.key === "projects");
  return (
    <nav
      aria-label="Places"
      className={cn(styles["bar"], "print:hidden")}
      data-phone-bar
    >
      <ul>
        {projects ? <ProjectsTab place={projects} pathname={pathname} /> : null}
        {places
          .filter((place) => place.key !== "projects")
          .map((place) => (
            <Tab key={place.key} place={place} pathname={pathname} />
          ))}
      </ul>
    </nav>
  );
}
