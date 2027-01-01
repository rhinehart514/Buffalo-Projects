import { DetailSection } from "@/components/patterns/Detail";
import { LANDMARK_PHOTOS, PLACE_PHOTOS } from "@/places/photos";

/**
 * Every place photo's credit in one place, so the photos themselves carry
 * none. Each is under an open license that asks for credit; the footer
 * links here.
 */
export function CreditsSection() {
  // A photo can serve both a town and a landmark; list it once.
  const photos = [
    ...new Map(
      [...Object.values(PLACE_PHOTOS), ...Object.values(LANDMARK_PHOTOS)].map(
        (photo) => [photo.src, photo],
      ),
    ).values(),
  ];
  return (
    <DetailSection id="credits" title="Photo and map credits">
      <p>
        An event’s picture is the one its host published, from the event’s own
        page.
      </p>
      <ul className="max-w-(--page-measure) space-y-1 text-body">
        {photos.map((photo) => (
          <li key={photo.src}>
            {photo.alt}: {photo.author},{" "}
            <a
              className="text-link"
              href={photo.licenseUrl}
              rel="license noreferrer"
            >
              {photo.license}
            </a>
            , via{" "}
            <a className="text-link" href={photo.sourceUrl} rel="noreferrer">
              {photo.via}
            </a>
            , cropped
          </li>
        ))}
      </ul>
      <p>
        Map styles by{" "}
        <a className="text-link" href="https://openfreemap.org">
          OpenFreeMap
        </a>
        , using the{" "}
        <a className="text-link" href="https://openmaptiles.org">
          OpenMapTiles
        </a>{" "}
        schema and{" "}
        <a className="text-link" href="https://www.openstreetmap.org/copyright">
          OpenStreetMap
        </a>{" "}
        data.
      </p>
    </DetailSection>
  );
}
