"use client";

import { usePathname } from "next/navigation";

import styles from "./PhoneBar.module.css";
import { PLACE_ICONS, type PlaceIcon } from "./placeIcons";
import {
  isPlaceCurrent,
  SAVED,
  shellPlaces,
  type ShellPlace,
  type YourPlace,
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
  place: ShellPlace | YourPlace;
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
        <Icon size={22} weight="fill" aria-hidden />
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

/** Buffalo's places a thumb reaches; the menu holds the rest. */
const TABS = new Set<ShellPlace["key"]>(["jobs", "events", "funding"]);

/**
 * The phone's bottom tab bar: what you are making, the three lists people
 * open most and Saved, each an icon over its word. Under 1024px only; the
 * whole list of places is in the menu, and search is the top bar's glass.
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
          .filter((place) => TABS.has(place.key))
          .map((place) => (
            <Tab key={place.key} place={place} pathname={pathname} />
          ))}
        <Tab place={SAVED} pathname={pathname} />
      </ul>
    </nav>
  );
}
