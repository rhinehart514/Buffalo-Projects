import { placePhoto, placePhotoSizes } from "./photos";
import styles from "./PlacePhoto.module.css";

import { ResolvingImage } from "@/components/ui/ResolvingImage";

/**
 * A town's photo across the top of its page; its credit is on
 * /legal/credits. Nothing for a town without one.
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
        {...placePhotoSizes(photo)}
        alt={photo.alt}
        width={photo.width}
        height={photo.height}
        decoding="async"
      />
    </figure>
  );
}
