import type { Metadata } from "next";

import { DetailSection } from "@/components/patterns/Detail";
import { PublicLegalPage } from "@/components/public/PublicLegalPage";
import { publicPageMetadata } from "@/lib/publicPages";
import { LANDMARK_PHOTOS, PLACE_PHOTOS } from "@/places/photos";

const PATH = "/legal/credits";
const DESCRIPTION =
  "Who took the photos on Buffalo Projects, and the license each is used under.";

export const metadata: Metadata = publicPageMetadata({
  title: "Photo credits",
  description: DESCRIPTION,
  path: PATH,
});

const SECTIONS = [
  {
    heading: "Event pictures",
    body: "An event's picture is the one its host published, from the event's own page, which each event links to.",
  },
] as const;

/**
 * Every place photo's credit in one place, so the photos themselves carry
 * none (12/18). Each is under an open license that asks for credit; the
 * footer links here.
 */
export default function CreditsPage() {
  // A photo can serve both a town and a landmark; list it once.
  const photos = [
    ...new Map(
      [...Object.values(PLACE_PHOTOS), ...Object.values(LANDMARK_PHOTOS)].map(
        (photo) => [photo.src, photo],
      ),
    ).values(),
  ];
  return (
    <PublicLegalPage
      title="Photo credits"
      path={PATH}
      description={DESCRIPTION}
      updatedAt="2026-12-18"
      updatedLabel="December 18, 2026"
      sections={SECTIONS}
    >
      <DetailSection id="place-photos" title="Place photos">
        <ul className="mt-3 grid gap-2 px-2 text-read text-ink-2">
          {photos.map((photo) => (
            <li key={photo.src}>
              {photo.alt}: {photo.author},{" "}
              <a
                className="text-link underline"
                href={photo.licenseUrl}
                rel="license noreferrer"
              >
                {photo.license}
              </a>
              , via{" "}
              <a
                className="text-link underline"
                href={photo.sourceUrl}
                rel="noreferrer"
              >
                {photo.via}
              </a>
              , cropped
            </li>
          ))}
        </ul>
      </DetailSection>
    </PublicLegalPage>
  );
}
