import { placePhoto } from "./photos";
import styles from "./PlacePhoto.module.css";

import { ResolvingImage } from "@/components/ui/ResolvingImage";

/**
 * A town's photo across the top of its page, with its credit under it:
 * author, license and the file's page, each linked. Nothing for a town
 * without one.
 */
export function PlacePhoto({ place }: { place: string }) {
  const photo = placePhoto(place);
  if (!photo) {
    return null;
  }
  return (
    <figure className={styles["photo"]}>
      <ResolvingImage
        src={photo.src}
        alt={photo.alt}
        width={photo.width}
        height={photo.height}
        decoding="async"
      />
      <figcaption>
        Photo: {photo.author},{" "}
        <a href={photo.licenseUrl} rel="license noreferrer">
          {photo.license}
        </a>
        , via{" "}
        <a href={photo.sourceUrl} rel="noreferrer">
          {photo.via}
        </a>
        , cropped
      </figcaption>
    </figure>
  );
}
