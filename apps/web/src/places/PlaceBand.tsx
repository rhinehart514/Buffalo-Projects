import type { PlacePhoto } from "./photos";
import styles from "./PlaceBand.module.css";

/**
 * A place across the top of a page, edge to edge, printed in ink, with its
 * credit in the corner. Home and the projects door carry one; nothing else.
 */
export function PlaceBand({
  photo,
  size = "band",
}: {
  photo: PlacePhoto;
  /** `band` is home's strip; `cover` is taller, for the projects door. */
  size?: "band" | "cover";
}) {
  return (
    <figure className={styles["band"]} data-size={size}>
      <img
        src={photo.ink}
        alt={photo.alt}
        width={photo.width}
        height={photo.height}
        decoding="async"
        fetchPriority="high"
        style={{ objectPosition: photo.focus }}
      />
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
