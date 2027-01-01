import { expect, it } from "vitest";

import { OccupationKit } from "./OccupationKit";
import Page, { generateMetadata } from "./page";

const at = (occupation?: string) => ({
  searchParams: Promise.resolve(occupation ? { occupation } : {}),
});

it("opens on the occupation its address names", async () => {
  const page = await Page(at("29-1141"));
  expect(page.type).toBe(OccupationKit);
  expect(page.props.kit.title).toBe("Registered Nurses");
});

it("opens a code the state reports combined on its group", async () => {
  const page = await Page(at("31-1121"));
  expect(page.props.kit.socCode).toBe("31-1120");
});

it("opens on the whole list with no occupation, or one the state doesn't report", async () => {
  expect((await Page(at())).type).not.toBe(OccupationKit);
  expect((await Page(at("99-9999"))).type).not.toBe(OccupationKit);
});

it("names one page as the original for every occupation", async () => {
  const [list, nurses] = await Promise.all([
    generateMetadata(at()),
    generateMetadata(at("29-1141")),
  ]);
  expect(nurses.alternates?.canonical).toBe(list.alternates?.canonical);
  expect(JSON.stringify(nurses.title)).toContain("Registered Nurses");
});
