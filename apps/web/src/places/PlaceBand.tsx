import type { ReactNode } from "react";

import type { PlacePhoto } from "./photos";
import styles from "./PlaceBand.module.css";

import { ResolvingImage } from "@/components/ui/ResolvingImage";

/**
 * A place across the top of a page, edge to edge, with its credit in the
 * corner. A list prints it in ink (`tone="ink"`); a record opened on its own
 * shows the photo itself (`tone="color"`). `mark` sits on its lower edge: the
 * organization's logo on a record's page.
 */
export function PlaceBand({
  photo,
  tone = "ink",
  size = "band",
  mark = null,
}: {
  photo: PlacePhoto;
  tone?: "ink" | "color";
  /** `band` is a list's strip; `cover` is taller, for a record's page;
   * `hero` is home's, the tallest, the one picture the site leads with. */
  size?: "band" | "cover" | "hero";
  mark?: ReactNode;
}) {
  return (
    <figure className={styles["band"]} data-size={size} data-tone={tone}>
      <ResolvingImage
        src={tone === "ink" ? photo.ink : photo.src}
        alt={photo.alt}
        width={photo.width}
        height={photo.height}
        decoding="async"
        fetchPriority="high"
        style={{ objectPosition: photo.focus }}
      />
      {mark ? <div className={styles["mark"]}>{mark}</div> : null}
      <figcaption>
        {photo.author},{" "}
        <a href={photo.licenseUrl} rel="license noreferrer">
          {photo.license}
        </a>
        ,{" "}
        <a href={photo.sourceUrl} rel="noreferrer">
          {photo.via}
        </a>
      </figcaption>
    </figure>
  );
}
