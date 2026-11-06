import { afterEach, describe, expect, it, vi } from "vitest";

import { guidePublicPages } from "../(public)/guides/publicPages";

import { upcomingTechEvents } from "@/components/public/guides/guideDates";
import { loadPublishedMapContext } from "@/composition/publicMap";
import {
  adoptEventRecords,
  BUNDLED_EVENT_RECORDS,
  resetEventRecordsForTests,
} from "@/events/liveRecords";
import { eventIndexPage, eventPublicPages } from "@/events/publicPages";
import { eventContextFromSource } from "@/events/readContext";
import { createPublicMapContext } from "@/map/data";
import { getBuffaloNowProjection } from "@/queries/buffaloNow";

const today = "2026-11-05";
const generatedAt = "2026-11-05T17:00:00.000Z";

afterEach(() => {
  resetEventRecordsForTests();
  vi.useRealTimers();
});

describe("captured Events consumers", () => {
  it("preserves supplied-snapshot output through a live advance during Map composition", async () => {
    vi.setSystemTime(new Date(generatedAt));
    const captured = eventContextFromSource(today, BUNDLED_EVENT_RECORDS);
    const originalProjection = getBuffaloNowProjection(today, generatedAt);
    const originalMap = createPublicMapContext(today, generatedAt);
    const originalGuides = guidePublicPages();
    const originalUpcoming = upcomingTechEvents(8, today);
    const originalPages = await eventPublicPages(captured);
    const originalIndex = eventIndexPage(captured);
    const context = await loadPublishedMapContext(
      today,
      generatedAt,
      {
        listSpaces: async () => {
          adoptEventRecords({
            version: "newer-empty-inventory",
            generatedAt: "2030-01-01T00:00:00.000Z",
            records: [],
          });
          return [];
        },
        listSessions: async () => [],
      },
      captured,
    );

    expect(originalProjection.data.events.length).toBeGreaterThan(0);
    expect(getBuffaloNowProjection(today, generatedAt).data.events).toEqual([]);
    expect(JSON.stringify(context.sourceProjection)).toBe(
      JSON.stringify(originalProjection),
    );
    expect(JSON.stringify(context.field())).toBe(
      JSON.stringify(originalMap.field()),
    );
    expect(guidePublicPages(captured)).toEqual(originalGuides);
    expect(upcomingTechEvents(8, captured.today, captured.events)).toEqual(
      originalUpcoming,
    );
    expect(await eventPublicPages(captured)).toEqual(originalPages);
    expect(eventIndexPage(captured)).toEqual(originalIndex);
  });
});
