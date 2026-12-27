import type { ReactNode } from "react";

import { placePhotoSizes, type PlacePhoto } from "./photos";
import styles from "./PlaceBand.module.css";

import { ResolvingImage } from "@/components/ui/ResolvingImage";

/**
 * A place's photo across the top of a page, edge to edge; its credit is on
 * /legal/credits. `mark` sits on its lower edge: the organization's logo on a
 * record's page.
 */
export function PlaceBand({
  photo,
  size = "band",
  mark = null,
}: {
  photo: PlacePhoto;
  /** `band` is a list's strip; `cover` is taller, for a record's page;
   * `hero` is home's, the tallest, the one picture the site leads with. */
  size?: "band" | "cover" | "hero";
  mark?: ReactNode;
}) {
  return (
    <figure className={styles["band"]} data-size={size}>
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
