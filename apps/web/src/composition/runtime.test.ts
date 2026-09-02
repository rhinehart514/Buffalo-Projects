import { describe, expect, it } from "vitest";

import { PUBLIC_EVENTS } from "@/events/publicIndex";
import { jobSlug, PUBLIC_JOBS } from "@/jobs/publicIndex";

import {
  BUFFALO_CAPABILITY_REGISTRY,
  BUFFALO_MODULE_MANIFESTS,
  buffaloCompositionIssues,
  findComposedEvent,
  findComposedJob,
} from "./runtime";

describe("Buffalo module composition root", () => {
  it("registers every authored capability and renderer exactly once", () => {
    expect(BUFFALO_MODULE_MANIFESTS.map(({ id }) => id)).toEqual([
      "jobs",
      "events",
    ]);
    expect(
      BUFFALO_CAPABILITY_REGISTRY.listModules().map(({ id }) => id),
    ).toEqual(["jobs", "events"]);
    expect(BUFFALO_CAPABILITY_REGISTRY.capabilityCount).toBe(2);
    expect(buffaloCompositionIssues()).toEqual([]);
  });

  it("resolves and compiles the canonical Job Object through one path", () => {
    const expected = PUBLIC_JOBS[0];
    expect(expected).toBeDefined();
    if (!expected) {
      throw new Error("Expected a published opening fixture");
    }

    const composed = findComposedJob(jobSlug(expected));
    expect(composed?.record).toBe(expected);
    expect(composed).toMatchObject({
      surface: {
        surface: "object",
        renderer: { id: "jobs.opening-object-renderer" },
      },
      view: {
        kind: "job-object",
        title: expected.title,
        checkedAt: expected.checkedAt,
        sourceId: expected.sourceId,
        detailPath: `/jobs/${jobSlug(expected)}`,
      },
    });
  });

  it("resolves and compiles the canonical Event Object through one path", () => {
    const expected = PUBLIC_EVENTS[0];
    expect(expected).toBeDefined();
    if (!expected) {
      throw new Error("Expected a published event fixture");
    }

    const composed = findComposedEvent(expected.id);
    expect(composed?.record).toBe(expected);
    expect(composed).toMatchObject({
      surface: {
        surface: "object",
        renderer: { id: "events.event-object-renderer" },
        slots: { authority: { kind: "host", label: expected.host } },
      },
      view: { kind: "event-object", name: expected.name, host: expected.host },
    });
    expect(composed?.view).toMatchObject({
      dateOrCadence: expected.dateOrCadence,
      audience: expected.audience,
      type: expected.type,
      status: expected.status,
      checkedAt: expected.checkedAt,
      detailPath: `/events/${expected.id}`,
    });
  });
});
