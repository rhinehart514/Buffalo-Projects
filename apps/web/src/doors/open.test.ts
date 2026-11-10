import { describe, expect, it } from "vitest";

import { DOORS } from "./catalog";
import { openDoors, wantsWithoutDoors } from "./open";

const TODAY = "2026-11-10";

describe("openDoors", () => {
  it("shows nothing to someone who hasn't said what they want", () => {
    expect(openDoors({ wants: [], held: new Set(), todayIso: TODAY })).toEqual(
      [],
    );
  });

  it("orders by what the person wants most, then by how few papers are missing", () => {
    const doors = openDoors({
      wants: ["job", "clients"],
      held: new Set(["countyVendorList"]),
      todayIso: TODAY,
    });
    expect(doors.map((item) => item.door.id)).toEqual([
      "wage-reimbursement",
      "freelance-contract",
      "erie-quotes",
      "ub-quote",
      "nys-discretionary",
      "nys-certified",
    ]);
    expect(
      doors.find((item) => item.door.id === "erie-quotes")?.missing,
    ).toEqual([]);
    expect(doors.find((item) => item.door.id === "ub-quote")?.missing).toEqual([
      "vendorId",
      "taxForm",
      "insurance",
    ]);
  });

  it("marks a door old once its source hasn't been re-read in four months", () => {
    const [door] = openDoors({
      wants: ["skill"],
      held: new Set(),
      todayIso: "2027-04-01",
    });
    expect(door).toMatchObject({ old: true });
    expect(
      openDoors({
        wants: ["skill"],
        held: new Set(),
        todayIso: "2027-01-15",
      })[0],
    ).toMatchObject({ old: false });
  });

  it("names the wants it has nothing verified for", () => {
    expect(wantsWithoutDoors(["clients", "collaborator", "money"])).toEqual([
      "collaborator",
      "money",
    ]);
  });
});

describe("the catalog", () => {
  it("gives every door a source, a day it was read, and a sentence", () => {
    for (const door of DOORS) {
      expect(door.source.url).toMatch(/^https:\/\//);
      expect(door.source.readOn).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(door.says.endsWith(".")).toBe(true);
      expect(door.wants.length).toBeGreaterThan(0);
    }
    expect(new Set(DOORS.map((door) => door.id)).size).toBe(DOORS.length);
  });
});
