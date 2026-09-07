"use client";

import Image from "next/image";

import {
  eventTimePresentation,
  matchesEventTimeScope,
} from "./eventPresentation";
import styles from "./MapIntroduction.module.css";
import type { PublicMapFieldItem } from "./types";

import { Button } from "@/components/ui/Button";
import { ArrowRight, X } from "@/icons";

export function introductionDiscoveries(
  items: readonly PublicMapFieldItem[],
  now: Date,
) {
  const events = items
    .filter(
      (item) =>
        item.kind === "event" && matchesEventTimeScope(item, "upcoming", now),
    )
    .sort(
      (left, right) =>
        (eventTimePresentation(left, now)?.startValue ?? Infinity) -
        (eventTimePresentation(right, now)?.startValue ?? Infinity),
    );
  const organization = items.find(
    (item) => item.objectType === "organization" && item.recordCount > 0,
  );
  const discoveries = events.slice(0, 2);
  if (organization) {
    discoveries.push(organization);
  }
  return discoveries;
}

export function MapIntroduction({
  items,
  now,
  onDismiss,
  onStart,
  onSelect,
  onHover,
}: {
  items: readonly PublicMapFieldItem[];
  now: Date;
  onDismiss: () => void;
  onStart: (intent: "events" | "jobs") => void;
  onSelect: (id: string) => void;
  onHover: (id: string | null) => void;
}) {
  const discoveries = introductionDiscoveries(items, now);
  const hasEvents = items.some(
    (item) => item.kind === "event" && matchesEventTimeScope(item, "week", now),
  );
  const hasJobs = items.some((item) => item.kind === "job");
  return (
    <section
      className={styles["introduction"]}
      aria-labelledby="map-introduction-title"
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          event.stopPropagation();
          onDismiss();
        }
      }}
    >
      <div className={styles["topline"]}>
        <span>Welcome to Buffalo Projects</span>
        <Button
          variant="ghost"
          size="icon"
          onClick={onDismiss}
          aria-label="Dismiss map introduction"
        >
          <X aria-hidden />
        </Button>
      </div>
      <h1 id="map-introduction-title">
        Find something <br />
        worth doing <br />
        <span>in Buffalo.</span>
      </h1>
      <p className={styles["description"]}>
        People to meet. Work to explore. Start with something that catches your
        eye.
      </p>
      <div className={styles["starts"]}>
        {hasEvents ? (
          <Button
            variant="continuation"
            size="content"
            onClick={() => onStart("events")}
          >
            Events this week <ArrowRight aria-hidden />
          </Button>
        ) : null}
        {hasJobs ? (
          <Button
            variant="outline"
            size="content"
            onClick={() => onStart("jobs")}
          >
            Organizations hiring <ArrowRight aria-hidden />
          </Button>
        ) : null}
      </div>
      {discoveries.length ? (
        <div className={styles["discoveries"]}>
          <p>Start exploring</p>
          <ol>
            {discoveries.map((item) => (
              <li key={item.id}>
                <Button
                  variant="ghost"
                  size="content"
                  className={styles["discovery"]}
                  onClick={() => onSelect(item.id)}
                  onPointerEnter={() => onHover(item.id)}
                  onPointerLeave={() => onHover(null)}
                  onFocus={() => onHover(item.id)}
                  onBlur={() => onHover(null)}
                >
                  {item.markerImage ? (
                    <Image
                      src={item.markerImage.src}
                      alt=""
                      width={56}
                      height={56}
                      sizes="56px"
                    />
                  ) : null}
                  <span>
                    <small>
                      {item.kind === "event"
                        ? eventTimePresentation(item, now)?.exactLabel
                        : `${item.recordCount} open roles`}
                    </small>
                    <strong>{item.title}</strong>
                    <span>{item.locationLabel}</span>
                  </span>
                  <ArrowRight aria-hidden />
                </Button>
              </li>
            ))}
          </ol>
        </div>
      ) : (
        <p className={styles["description"]}>
          Explore the map or search for something specific above.
        </p>
      )}
      <Button
        variant="ghost"
        size="content"
        className={styles["skip"]}
        onClick={onDismiss}
      >
        Explore on my own <ArrowRight aria-hidden />
      </Button>
    </section>
  );
}
