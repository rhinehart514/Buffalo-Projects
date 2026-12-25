"use client";

/**
 * Thumb - a project, shown as the picture its own page offers. Without one,
 * its site's mark; without that, its first letter on the sunk ground.
 */

import { useState } from "react";

import {
  missedPictures,
  OwnPicture,
  shownPictures,
  type PictureState,
  type ReadOwn,
} from "./OwnPicture";

export function Thumb({
  name,
  picture,
  readPicture,
  mark,
  size = "row",
  morph,
}: {
  /** A name shared with the same picture on another screen: it travels there. */
  morph?: string | undefined;
  name: string;
  picture?: string | null | undefined;
  readPicture: ReadOwn;
  mark?: string | null | undefined;
  size?: "row" | "cover" | "tile";
}) {
  // The mark covers the letter only once it has drawn; until then, or if it
  // never does, the first letter shows on the sunk ground.
  const [markState, setMarkState] = useState<PictureState>(
    mark && shownPictures.has(mark)
      ? "shown"
      : mark && missedPictures.has(mark)
        ? "failed"
        : "waiting",
  );
  const showMark = !picture && Boolean(mark) && markState !== "failed";
  return (
    <span
      data-slot="thumb"
      data-size={size}
      data-mark={showMark}
      style={morph ? { viewTransitionName: morph } : undefined}
      aria-hidden
    >
      {name.trim()[0]?.toUpperCase()}
      {picture ? (
        <OwnPicture path={picture} read={readPicture} />
      ) : mark && showMark ? (
        <span
          style={{
            position: "absolute",
            inset: 0,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            background: markState === "shown" ? "inherit" : undefined,
          }}
        >
          <img
            src={mark}
            alt=""
            loading="lazy"
            referrerPolicy="no-referrer"
            onLoad={() => {
              shownPictures.add(mark);
              setMarkState("shown");
            }}
            onError={() => {
              missedPictures.add(mark);
              setMarkState("failed");
            }}
          />
        </span>
      ) : null}
    </span>
  );
}
