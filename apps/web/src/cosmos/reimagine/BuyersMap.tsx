"use client";

// Exploration. A project's buyers, placed where they are. Each Buffalo
// neighborhood is its name, set at its real location, sized by how many
// people there asked the city for help with the problem the project solves.
// Picking one opens what to send there.

import { useLayoutEffect, useMemo, useRef, useState } from "react";

import styles from "./BuyersMap.module.css";

import { Button } from "@/components/ui/Button";
import { cn } from "@/lib/utils";

export interface Neighborhood {
  readonly name: string;
  readonly complaints: number;
  readonly traps: number;
  readonly lat: number;
  readonly lon: number;
}

type Measure = "complaints" | "traps";

const WORDS: Record<Measure, string> = {
  complaints: "rodent and pest complaints",
  traps: "asked the city for a trap",
};

export function BuyersMap({
  project,
  source,
  places,
}: {
  project: string;
  source: string;
  places: readonly Neighborhood[];
}) {
  const [measure, setMeasure] = useState<Measure>("traps");
  const ranked = useMemo(
    () => [...places].sort((a, b) => b[measure] - a[measure]),
    [places, measure],
  );
  const [picked, setPicked] = useState(ranked[0]?.name ?? "");
  const place = places.find((item) => item.name === picked) ?? ranked[0];
  const total = places.reduce((sum, item) => sum + item[measure], 0);
  const top = Math.max(...places.map((item) => item[measure]), 1);
  const lats = places.map((item) => item.lat);
  const lons = places.map((item) => item.lon);
  const [minLat, maxLat] = [Math.min(...lats), Math.max(...lats)];
  const [minLon, maxLon] = [Math.min(...lons), Math.max(...lons)];
  const rank = place ? ranked.indexOf(place) + 1 : 0;
  const field = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState({ width: 800, height: 840 });
  useLayoutEffect(() => {
    const element = field.current;
    if (!element) {
      return;
    }
    const observer = new ResizeObserver(([entry]) => {
      if (entry) {
        setBox({
          width: entry.contentRect.width,
          height: entry.contentRect.height,
        });
      }
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  // Largest first; a label that would sit on one already placed moves up or
  // down by its own height until it is clear.
  const labels = useMemo(() => {
    const placed: { x: number; y: number; w: number; h: number }[] = [];
    const out = new Map<
      string,
      { x: number; y: number; size: number; share: number }
    >();
    for (const item of ranked) {
      const share = item[measure] / top;
      const size = 12 + Math.sqrt(share) * 30;
      const w = (item.name.length + 3) * size * 0.52;
      const h = size * 1.15;
      const x = ((item.lon - minLon) / (maxLon - minLon)) * box.width;
      const baseY = ((maxLat - item.lat) / (maxLat - minLat)) * box.height;
      let y = baseY;
      for (const step of [0, 1, -1, 2, -2, 3, -3, 4, -4]) {
        y = baseY + step * h;
        const clear = placed.every(
          (other) =>
            Math.abs(other.x - x) * 2 >= other.w + w ||
            Math.abs(other.y - y) * 2 >= other.h + h,
        );
        if (clear) {
          break;
        }
      }
      placed.push({ x, y, w, h });
      out.set(item.name, { x, y, size, share });
    }
    return out;
  }, [ranked, measure, top, minLon, maxLon, minLat, maxLat, box]);

  return (
    <div className={styles["page"]}>
      <header className={styles["head"]}>
        <p className={styles["meta"]}>Who would buy {project}</p>
        <h1 className={styles["title"]}>
          {total.toLocaleString("en-US")} Buffalo residents{" "}
          {measure === "traps"
            ? "asked the city for a rodent trap"
            : "reported rats or pests to 311"}{" "}
          in 2023.
        </h1>
        <div className={styles["switch"]} role="group" aria-label="Size by">
          {(Object.keys(WORDS) as Measure[]).map((key) => (
            <button
              key={key}
              type="button"
              aria-pressed={measure === key}
              className={cn(styles["option"], measure === key && styles["on"])}
              onClick={() => setMeasure(key)}
            >
              {key === "traps" ? "Asked for a trap" : "All complaints"}
            </button>
          ))}
        </div>
      </header>

      <div className={styles["body"]}>
        <div
          ref={field}
          className={styles["field"]}
          aria-label="Buffalo neighborhoods"
        >
          {places.map((item) => {
            const label = labels.get(item.name);
            if (!label) {
              return null;
            }
            const { share } = label;
            return (
              <button
                key={item.name}
                type="button"
                aria-pressed={item.name === place?.name}
                className={cn(
                  styles["hood"],
                  item.name === place?.name && styles["picked"],
                )}
                style={{
                  left: `${label.x}px`,
                  top: `${label.y}px`,
                  fontSize: `${label.size}px`,
                  opacity: item.name === place?.name ? 1 : 0.3 + share * 0.7,
                }}
                onClick={() => setPicked(item.name)}
              >
                {item.name}
                <span className={styles["count"]}>{item[measure]}</span>
              </button>
            );
          })}
        </div>

        <ol className={styles["ranked"]} aria-label="Neighborhoods, most first">
          {ranked.slice(0, 8).map((item) => (
            <li key={item.name}>
              <button
                type="button"
                aria-pressed={item.name === place?.name}
                className={cn(
                  styles["rankRow"],
                  item.name === place?.name && styles["picked"],
                )}
                onClick={() => setPicked(item.name)}
              >
                <span>{item.name}</span>
                <span className={styles["count"]}>{item[measure]}</span>
              </button>
            </li>
          ))}
        </ol>

        {place ? (
          <aside className={styles["panel"]} aria-live="polite">
            <p className={styles["meta"]}>
              {rank === 1 ? "Most" : `${rank}th most`} in Buffalo
            </p>
            <h2 className={styles["place"]}>{place.name}</h2>
            <p className={styles["facts"]}>
              {place.complaints} rodent and pest complaints.{" "}
              <span className={styles["blue"]}>
                {place.traps} {place.traps === 1 ? "person" : "people"} asked
                the city for a trap.
              </span>
            </p>
            <div className={styles["draft"]}>
              <p className={styles["meta"]}>Ready to post in {place.name}</p>
              <p contentEditable suppressContentEditableWarning>
                {place.traps > 0
                  ? `${place.traps} of your neighbors asked the city for a rat trap last year. `
                  : `${place.name} filed ${place.complaints} rat and pest complaints last year. `}
                A trap catches one. {project} shows you where they get in: put
                the sensors out, watch the night play back, and see where they
                travel and nest. Built in Buffalo. Ships assembled, no setup.
              </p>
            </div>
            <div className={styles["actions"]}>
              <Button size="lg">Print 50 door cards</Button>
              <Button size="lg" variant="secondary">
                Copy the post
              </Button>
            </div>
            <p className={styles["meta"]}>{source}</p>
          </aside>
        ) : null}
      </div>
    </div>
  );
}
