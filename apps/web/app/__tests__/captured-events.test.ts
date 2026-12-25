import { afterEach, describe, expect, it, vi } from "vitest";

import { guidePublicPages } from "../(public)/guides/publicPages";

import { upcomingTechEvents } from "../(public)/guides/_lib/guideDates";
import * as eventSync from "@/events/syncLiveEvents";
import { eventIndexPage, eventPublicPages } from "@/events/publicPages";
import { readEventContext } from "@/events/readContext";
import { createPublicMapContext } from "@/search/data";
import { buffaloNowProjection } from "@/queries/buffaloNow";
import { BUNDLED_JOBS, bundledEventContext } from "@/test/publishedReads";

const today = "2026-11-05";
const generatedAt = "2026-11-05T17:00:00.000Z";

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe("captured Events consumers", () => {
  it("preserves supplied-snapshot output through a live advance during Map composition", async () => {
    vi.setSystemTime(new Date(generatedAt));
    const captured = bundledEventContext(today);
    const originalProjection = buffaloNowProjection(
      BUNDLED_JOBS,
      captured,
      generatedAt,
    );
    const originalMap = createPublicMapContext(
      BUNDLED_JOBS,
      captured,
      generatedAt,
    );
    const originalGuides = guidePublicPages(captured);
    const originalUpcoming = upcomingTechEvents(captured);
    const originalPages = eventPublicPages(captured);
    const originalIndex = eventIndexPage(captured);
    vi.spyOn(eventSync, "syncLiveEvents").mockResolvedValue({
      version: "newer-empty-inventory",
      generatedAt: "2030-01-01T00:00:00.000Z",
      records: [],
    });
    const advanced = await readEventContext(today);
    const context = createPublicMapContext(BUNDLED_JOBS, captured, generatedAt);

    expect(originalProjection.data.events.length).toBeGreaterThan(0);
    expect(
      buffaloNowProjection(BUNDLED_JOBS, advanced, generatedAt).data.events,
    ).toEqual([]);
    expect(JSON.stringify(context.sourceProjection)).toBe(
      JSON.stringify(originalProjection),
    );
    expect(JSON.stringify(context.field())).toBe(
      JSON.stringify(originalMap.field()),
    );
    expect(guidePublicPages(captured)).toEqual(originalGuides);
    expect(upcomingTechEvents(captured)).toEqual(originalUpcoming);
    expect(eventPublicPages(captured)).toEqual(originalPages);
    expect(eventIndexPage(captured)).toEqual(originalIndex);
  });
});
