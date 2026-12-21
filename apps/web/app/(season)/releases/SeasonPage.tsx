"use client";

import Image from "next/image";
import { useCallback, useEffect, useState } from "react";

import styles from "./SeasonPage.module.css";

import { Link } from "@/components/common/Link";
import { RELEASES_PATH } from "@/releases/releases";
import { EarlyBuilderPass } from "@/releases/season/EarlyBuilderPass";
import { isPassDay, seasonDoors } from "@/releases/season/season";
import { SeasonCard, type SeasonView } from "@/releases/season/SeasonCard";

const NAV = [
  { href: "/jobs", label: "Jobs" },
  { href: "/events", label: "Events" },
  { href: "/funding", label: "Funding" },
  { href: "/projects", label: "Projects" },
  { href: RELEASES_PATH, label: "Releases" },
] as const;

interface Place {
  view: SeasonView;
  door: number | null;
}

/** ?view=calendar opens the card; ?door=15 opens a door (and the card). */
function fromSearch(search: string): Place {
  const params = new URLSearchParams(search);
  const door = Number(params.get("door"));
  const hasDoor = Number.isInteger(door) && door > 0;
  return {
    view: hasDoor || params.get("view") === "calendar" ? "spread" : "front",
    door: hasDoor ? door : null,
  };
}

/**
 * Feeds and JSON-LD link an item as #day-1-board. The item sits on its
 * door's tag, so the link opens that door.
 */
function doorFromHash(hash: string, today: string): number | null {
  const day = Number(/^#day-(\d+)-/.exec(hash)?.[1]);
  const door = seasonDoors(today).find(
    (candidate) => candidate.day === day && candidate.state === "open",
  );
  return door?.number ?? null;
}

function toSearch({ view, door }: Place): string {
  if (door !== null) {
    return `?door=${door}`;
  }
  return view === "spread" ? "?view=calendar" : "";
}

/** The card on green felt under its own nav, with its place in the URL. */
export function SeasonPage({
  today,
  initialView,
  initialDoor,
}: {
  today: string;
  initialView: SeasonView;
  initialDoor: number | null;
}) {
  const [place, setPlace] = useState<Place>({
    view: initialView,
    door: initialDoor,
  });

  // On arrival and on Back or Forward: a feed link's door wins over the query.
  useEffect(() => {
    const read = () => {
      const linked = doorFromHash(window.location.hash, today);
      setPlace(
        linked === null
          ? fromSearch(window.location.search)
          : { view: "spread", door: linked },
      );
    };
    if (window.location.hash) {
      read();
    }
    window.addEventListener("popstate", read);
    return () => window.removeEventListener("popstate", read);
  }, [today]);

  const onView = useCallback((view: SeasonView, door: number | null) => {
    const next = { view, door };
    window.history.pushState(null, "", `${RELEASES_PATH}${toSearch(next)}`);
    setPlace(next);
  }, []);

  const pass = isPassDay(today) && place.door === 5;

  return (
    <div className={styles["felt"]} data-view={pass ? "pass" : place.view}>
      <h1 className="sr-only">
        Season&rsquo;s Launchings: Buffalo Projects releases
      </h1>
      <a href="#season-card" className={styles["skip"]}>
        Skip to the card
      </a>
      <nav className={styles["nav"]} aria-label="Buffalo Projects">
        <Link href="/" className={styles["brand"]}>
          <span className={styles["tile"]}>
            <Image
              src="/releases/season/door-rocket.svg"
              alt=""
              width={18}
              height={18}
              unoptimized
            />
          </span>
          Buffalo Projects
        </Link>
        <ul className={styles["links"]}>
          {NAV.map((item) => (
            <li key={item.href}>
              <Link
                href={item.href}
                aria-current={item.href === RELEASES_PATH ? "page" : undefined}
              >
                {item.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <div id="season-card" tabIndex={-1} className={styles["stage"]}>
        {pass ? (
          <EarlyBuilderPass today={today} />
        ) : (
          <SeasonCard
            today={today}
            view={place.view}
            door={place.door}
            onView={onView}
          />
        )}
      </div>
    </div>
  );
}
