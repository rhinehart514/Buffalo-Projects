"use client";

/**
 * CoverImage - an event's cover inside its frame. Until the picture has
 * drawn, and if it never does, the host's first letter shows on the frame's
 * sunk ground, never a dark block, under the halftone dots it resolves from
 * (`ResolvingImage`); once it has drawn the letter goes, so a
 * cover with clear parts never shows it through. Our own pictures come
 * through the image route at twice the frame's size, so a small cover stays
 * sharp. It draws into the caller's frame and has no element of its own.
 */

import Image from "next/image";
import { useState } from "react";

import type { PictureState } from "./OwnPicture";
import { useResolvingImage } from "./ResolvingImage";

export function CoverImage({
  src,
  host,
  sizes = "72px",
}: {
  src?: string | null | undefined;
  host: string;
  /** How wide it draws, so the route serves a sharp enough picture. */
  sizes?: string;
}) {
  const [state, setState] = useState<PictureState>("waiting");
  const ref = useResolvingImage();
  const props = {
    ref,
    onLoad: () => setState("shown"),
    onError: () => setState("failed"),
  };
  return (
    <>
      {state === "shown" ? null : host.trim()[0]?.toUpperCase()}
      {!src || state === "failed" ? null : src.startsWith("/") &&
        !src.startsWith("/api/") ? (
        // A row's frame is 36 px wide (72 at 2x); a sheet asks for more.
        <Image {...props} alt="" src={src} fill sizes={sizes} />
      ) : (
        <img {...props} alt="" src={src} loading="lazy" />
      )}
    </>
  );
}
