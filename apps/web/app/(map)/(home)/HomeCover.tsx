"use client";

import Image from "next/image";
import { type SyntheticEvent, useState } from "react";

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

/** A cover this much bare paper is a logo or a flyer's text, not a picture. */
export const PLAIN_COVER_SHARE = 0.6;

/**
 * How much of the part of a picture the card shows (its middle, cropped to
 * the card's 16:9) is near-white paper, read from a 32 × 18 copy. A picture
 * from another site can't be read back; it counts as a picture.
 */
export function bareShare(image: HTMLImageElement): number {
  const canvas = document.createElement("canvas");
  canvas.width = 32;
  canvas.height = 18;
  const context = canvas.getContext("2d");
  const { naturalWidth: width, naturalHeight: height } = image;
  if (!context || !width || !height) {
    return 0;
  }
  const scale = Math.min(width / 16, height / 9);
  const cropWidth = 16 * scale;
  const cropHeight = 9 * scale;
  try {
    context.drawImage(
      image,
      (width - cropWidth) / 2,
      (height - cropHeight) / 2,
      cropWidth,
      cropHeight,
      0,
      0,
      32,
      18,
    );
    const { data } = context.getImageData(0, 0, 32, 18);
    let bare = 0;
    for (let index = 0; index < data.length; index += 4) {
      const [red = 0, green = 0, blue = 0, alpha = 0] = data.subarray(
        index,
        index + 4,
      );
      const light = 0.2126 * red + 0.7152 * green + 0.0722 * blue;
      if (alpha < 16 || light > 235) {
        bare += 1;
      }
    }
    return bare / (data.length / 4);
  } catch {
    return 0;
  }
}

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
 * An event's cover on home, printed in the band's one ink so four hosts'
 * promos read as one set. A host's picture that is mostly bare paper (a
 * logo, a flyer's lettering) prints as almost nothing, so it gives way to
 * the event's day, as does an event with no cover; the day also holds the
 * frame while the picture loads.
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
    onLoad: (event: SyntheticEvent<HTMLImageElement>) =>
      setLook(
        bareShare(event.currentTarget) >= PLAIN_COVER_SHARE
          ? "plain"
          : "picture",
      ),
    onError: () => setLook("plain"),
  };
  return (
    <span className={styles["cover"]} data-ink={picture ? "" : undefined}>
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
