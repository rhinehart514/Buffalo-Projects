import { expect, it } from "vitest";

import { readPlaces, segmentText } from "./searchPlaces";

import { listWnyMunicipalities } from "@/jobs/wnyMunicipalities";

it("knows every listed Western New York place", () => {
  const unread = listWnyMunicipalities().filter(({ name }) => {
    const text = segmentText(`jobs near ${name} welding`);
    return readPlaces(text).locations.join() !== segmentText(name);
  });

  expect(unread).toEqual([]);
});
