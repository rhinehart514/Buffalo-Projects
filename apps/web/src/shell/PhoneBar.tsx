"use client";

import { usePathname } from "next/navigation";

import styles from "./PhoneBar.module.css";
import { PLACE_ICONS, type PlaceIcon } from "./placeIcons";
import {
  isPlaceCurrent,
  shellPlaces,
  type ShellPlace,
} from "./publicNavigation";
import { useYourProjectCount } from "./ShellYours";
import { useShellSession } from "./useShellSession";

import { Link } from "@/components/common/Link";
import { cn } from "@/lib/utils";

function Tab({
  place,
  label = place.label,
  icon: Icon = PLACE_ICONS[place.key],
  pathname,
}: {
  place: ShellPlace;
  label?: string;
  icon?: PlaceIcon;
  pathname: string;
}) {
  return (
    <li>
      <Link
        href={place.href}
        aria-current={isPlaceCurrent(place, pathname) ? "page" : undefined}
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
    <Tab
      place={place}
      label="Start"
      icon={PLACE_ICONS.start}
      pathname={pathname}
    />
  );
}

/**
 * The phone's bottom tab bar: yours first, as in the sidebar, then
 * Buffalo's four places, each an icon over its word, the one you are in in
 * ink. Under 1024px only; search is the top bar's glass and each list's own
 * filter field.
 */
export function PhoneBar() {
  // Null outside a route match (a not-found page rendered on its own).
  const pathname = usePathname() ?? "";
  const places = shellPlaces();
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
