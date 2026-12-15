"use client";

/**
 * Mark - an organization's logo, when we hold one. Without one (none held,
 * or it failed to load) nothing stands in for it: no letters, no tile. In a row the slot stays, empty, so every name starts on the same
 * column; on a record's page (`lg`) the slot goes and the name stands alone.
 * Letters on a grey square read as a logo and count nothing (2026-12-15).
 */

import { useState } from "react";

import { missedPictures, shownPictures, type PictureState } from "./OwnPicture";

export { monogram } from "./initials";

const SIZES = { sm: 24, md: 40, lg: 64 } as const;

export function Mark({
  name,
  src,
  size = "md",
}: {
  /** The organization's name: the logo's alt text. */
  name: string;
  /** Our own path to its logo; none leaves the slot empty. */
  src?: string | null | undefined;
  /** 24 px in a grid row, 40 beside a record's name, 64 on its page. */
  size?: keyof typeof SIZES;
}) {
  const [state, setState] = useState<PictureState>(
    src && shownPictures.has(src)
      ? "shown"
      : src && missedPictures.has(src)
        ? "failed"
        : "waiting",
  );
  const px = SIZES[size];
  const shown = (loaded: string) => {
    shownPictures.add(loaded);
    setState("shown");
  };
  return (
    <span
      data-slot="mark"
      data-size={size}
      data-empty={!src || state === "failed" ? "" : undefined}
    >
      {src && state !== "failed" ? (
        <img
          src={src}
          alt={name}
          width={px}
          height={px}
          loading="lazy"
          decoding="async"
          // A logo that drew before the page woke up fires no load event.
          ref={(image) => {
            if (
              image?.complete &&
              image.naturalWidth > 0 &&
              state !== "shown"
            ) {
              shown(src);
            }
          }}
          onLoad={() => shown(src)}
          onError={() => {
            missedPictures.add(src);
            setState("failed");
          }}
        />
      ) : null}
    </span>
  );
}
