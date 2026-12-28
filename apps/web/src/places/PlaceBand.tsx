import type { ReactNode } from "react";

import { placePhotoSizes, type PlacePhoto } from "./photos";
import styles from "./PlaceBand.module.css";

import { ResolvingImage } from "@/components/ui/ResolvingImage";

/**
 * A place's photo on a record's cover; its credit is on /legal/credits.
 * `mark` sits on its lower edge: the organization's logo.
 */
export function PlaceBand({
  photo,
  mark = null,
}: {
  photo: PlacePhoto;
  mark?: ReactNode;
}) {
  return (
    <figure className={styles["band"]}>
      <ResolvingImage
        src={photo.src}
        {...placePhotoSizes(photo)}
        alt={photo.alt}
        width={photo.width}
        height={photo.height}
        decoding="async"
        fetchPriority="high"
        style={{ objectPosition: photo.focus }}
      />
      {mark ? <div className={styles["mark"]}>{mark}</div> : null}
    </figure>
  );
}
