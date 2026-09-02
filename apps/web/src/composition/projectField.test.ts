import { describe, expect, it } from "vitest";

import { getProjectFieldCapabilityCatalog } from "./projectField";

describe("Project Field application composition", () => {
  it("discovers only the registered public read capabilities for Job and Event records", () => {
    expect(getProjectFieldCapabilityCatalog()).toEqual([
      {
        moduleId: "events",
        recordTypes: ["events.event"],
        capability: {
          id: "events.find",
          kind: "inspect",
          label: "Find a published event by its stable public identity.",
          effect: "read",
        },
      },
      {
        moduleId: "jobs",
        recordTypes: ["jobs.opening"],
        capability: {
          id: "jobs.find-opening",
          kind: "inspect",
          label:
            "Resolve one published opening by its stable public detail slug.",
          effect: "read",
        },
      },
    ]);
  });

  it("returns an immutable catalog snapshot", () => {
    const catalog = getProjectFieldCapabilityCatalog();

    expect(Object.isFrozen(catalog)).toBe(true);
    expect(catalog.every(Object.isFrozen)).toBe(true);
    expect(
      catalog.every(({ recordTypes }) => Object.isFrozen(recordTypes)),
    ).toBe(true);
  });
});
