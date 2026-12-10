import { statSync } from "node:fs";
import path from "node:path";

import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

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
      expect(photo.credit).toContain(photo.author);
      expect(photo.credit).toContain(photo.license);
    },
  );

  it("keeps every file on our origin, and all of them small", () => {
    const bytes = entries.map(([, photo]) => {
      expect(photo.src).toMatch(/^\/places\/[a-z-]+\.jpg$/u);
      // Its ink copy is committed beside it; `pnpm photos:ink` makes it.
      expect(statSync(path.join(PUBLIC, photo.ink)).size).toBeGreaterThan(0);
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
  it("shows the photo with its credit, each part linked", () => {
    const photo = placePhoto("williamsville")!;
    render(<PlacePhoto place="williamsville" />);
    expect(screen.getByRole("img", { name: photo.alt })).toHaveAttribute(
      "src",
      photo.src,
    );
    const credit = screen.getByRole("figure").querySelector("figcaption");
    expect(credit?.textContent).toBe(photo.credit);
    expect(screen.getByRole("link", { name: photo.license })).toHaveAttribute(
      "href",
      photo.licenseUrl,
    );
    expect(
      screen.getByRole("link", { name: "Wikimedia Commons" }),
    ).toHaveAttribute("href", photo.sourceUrl);
  });

  it("shows nothing for a town without a photo", () => {
    const { container } = render(<PlacePhoto place="amherst" />);
    expect(container).toBeEmptyDOMElement();
  });
});
