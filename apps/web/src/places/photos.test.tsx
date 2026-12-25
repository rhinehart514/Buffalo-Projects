import { statSync } from "node:fs";
import path from "node:path";

import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { PlaceBand } from "./PlaceBand";
import { PlacePhoto } from "./PlacePhoto";
import { LANDMARK_PHOTOS, PLACE_PHOTOS, placePhoto } from "./photos";

const PUBLIC = path.resolve(__dirname, "../../public");
const REUSE_LICENSE =
  /^(?:CC BY(?:-SA)? \d\.\d(?: [A-Z]{2})?|CC0 1\.0|Public domain)$/u;

describe("place photos", () => {
  const entries = [
    ...Object.entries(PLACE_PHOTOS),
    ...Object.entries(LANDMARK_PHOTOS),
  ];

  it.each(entries)(
    "%s credits its author under a reuse license",
    (_, photo) => {
      expect(photo.author.trim()).not.toBe("");
      expect(photo.license).toMatch(REUSE_LICENSE);
      expect(photo.licenseUrl).toMatch(/^https:\/\/creativecommons\.org\//u);
      expect(photo.sourceUrl).toMatch(
        /^https:\/\/(?:commons\.wikimedia\.org\/wiki\/File:|www\.loc\.gov\/pictures\/item\/)/u,
      );
      expect(photo.alt.trim()).not.toBe("");
      expect(photo.author.trim()).not.toBe("");
    },
  );

  it("keeps every file on our origin, and all of them small", () => {
    const bytes = entries.map(([, photo]) => {
      expect(photo.src).toMatch(/^\/places\/[a-z-]+\.jpg$/u);
      return statSync(path.join(PUBLIC, photo.src)).size;
    });
    expect(bytes.reduce((sum, size) => sum + size, 0)).toBeLessThan(3_000_000);
  });

  it("has none for a town whose photos were weak", () => {
    expect(placePhoto("amherst")).toBeNull();
    expect(placePhoto("cheektowaga")).toBeNull();
    expect(placePhoto("toString")).toBeNull();
  });
});

describe("PlacePhoto", () => {
  it("shows the photo with no credit under it", () => {
    const photo = placePhoto("williamsville")!;
    render(<PlacePhoto place="williamsville" />);
    expect(screen.getByRole("img", { name: photo.alt })).toHaveAttribute(
      "src",
      photo.src,
    );
    expect(screen.getByRole("figure").querySelector("figcaption")).toBeNull();
  });

  it("gives a phone the 800 px file, not the whole photo", () => {
    render(
      <>
        <PlacePhoto place="buffalo" />
        <PlaceBand photo={LANDMARK_PHOTOS.sheas} />
      </>,
    );
    for (const [image, name] of [
      [screen.getAllByRole("img")[0], "buffalo"],
      [screen.getAllByRole("img")[1], "sheas"],
    ] as const) {
      expect(image).toHaveAttribute(
        "srcset",
        [800, 1200, 1600]
          .map((width) => `/places/${name}-${width}.webp ${width}w`)
          .join(", "),
      );
      expect(image?.getAttribute("sizes")).toMatch(/^\(max-width: 640px\)/u);
    }
  });

  it("shows nothing for a town without a photo", () => {
    const { container } = render(<PlacePhoto place="amherst" />);
    expect(container).toBeEmptyDOMElement();
  });
});
