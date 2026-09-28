import { describe, expect, it } from "vitest";
import { searchPeople } from "../search";
import type { IndexedPerson, Manifest } from "../types";
const manifest = {
  version: "test",
  createdAt: "2026-01-01",
  counts: { profiles: 3 },
  collectors: { developers: 2, researchers: 1 },
} as Manifest;
function person(
  id: string,
  name: string,
  collector: string,
  fields: Record<string, string>,
): IndexedPerson {
  return {
    id,
    name,
    collector,
    organization: "",
    role: "",
    location: "",
    regional_tie: "",
    evidence_date: "",
    observed_at: "",
    claimCount: 0,
    searchFields: { name, ...fields },
  };
}
const people = [
  person("a", "Zoë Example", "developers", {
    organization: "Buffalo Test Lab",
    enriched_evidence: "Robotics",
  }),
  person("b", "Buffalo Example", "researchers", {
    organization: "Test University",
  }),
  person("c", "Other Example", "developers", {
    organization: "Buffalo Test Lab",
  }),
];
describe("evidence search", () => {
  it("matches accents and multiple words across fields", () => {
    const r = searchPeople(people, manifest, "zoe robotics", "", 1);
    expect(r.total).toBe(1);
    expect(r.people[0]?.matchedFields).toEqual(["name", "enriched_evidence"]);
  });
  it("requires all terms and applies the source filter", () => {
    expect(
      searchPeople(people, manifest, "robotics missing", "", 1).total,
    ).toBe(0);
    expect(
      searchPeople(people, manifest, "buffalo", "researchers", 1).people.map(
        (p) => p.id,
      ),
    ).toEqual(["b"]);
  });
  it("ranks name matches before affiliation matches and hides the private search index", () => {
    const r = searchPeople(people, manifest, "buffalo", "", 99);
    expect(r.page).toBe(1);
    expect(r.people[0]?.id).toBe("b");
    expect(r.people[0]).not.toHaveProperty("searchFields");
  });
});
