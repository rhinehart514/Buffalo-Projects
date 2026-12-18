"use client";

import Image from "next/image";
import { useState } from "react";

import styles from "./HomeWeek.module.css";

const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

/** The event's day, the way a calendar shows it. */
function DateTile({ date }: { date: string }) {
  return (
    <span className={styles["dateTile"]} aria-hidden>
      <span className={styles["dateMonth"]}>
        {MONTHS[Number(date.slice(5, 7)) - 1]}
      </span>
      <span className={styles["dateDay"]}>{Number(date.slice(8, 10))}</span>
    </span>
  );
}

/**
 * An event's cover on home: the host's own picture as they published it.
 * An event with no cover, or one that fails to load, shows its day; the
 * day also holds the frame while the picture loads.
 */
export function HomeCover({
  src,
  date,
}: {
  src: string | null;
  /** The day it happens, YYYY-MM-DD. */
  date: string;
}) {
  const [look, setLook] = useState<"waiting" | "picture" | "plain">(
    src ? "waiting" : "plain",
  );
  const picture = look === "picture";
  const props = {
    alt: "",
    "data-shown": picture ? "" : undefined,
    onLoad: () => setLook("picture"),
    onError: () => setLook("plain"),
  };
  return (
    <span className={styles["cover"]}>
      {picture ? null : <DateTile date={date} />}
      {!src || look === "plain" ? null : src.startsWith("/") &&
        !src.startsWith("/api/") ? (
        <Image
          {...props}
          src={src}
          fill
          sizes="(min-width: 1024px) 320px, 82vw"
        />
      ) : (
        <img {...props} alt="" src={src} loading="lazy" />
      )}
    </span>
  );
}
