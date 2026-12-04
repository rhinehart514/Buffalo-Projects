"use client";

/**
 * Mark - an organization: the logo we hold for it, else its two letters on
 * the well. The letters are drawn first and stay until the logo has drawn,
 * so a slow or missing logo leaves a finished tile, never a hole.
 */

import { useState } from "react";

import { monogram } from "./initials";
import { missedPictures, shownPictures, type PictureState } from "./OwnPicture";

export { monogram } from "./initials";

const SIZES = { sm: 24, md: 40, lg: 64 } as const;

export function Mark({
  name,
  src,
  size = "md",
}: {
  /** The organization's name: the letters, and the logo's alt text. */
  name: string;
  /** Our own path to its logo; none shows the letters. */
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
    <span data-slot="mark" data-size={size}>
      {src && state === "shown" ? null : (
        <span aria-hidden="true">{monogram(name)}</span>
      )}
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
