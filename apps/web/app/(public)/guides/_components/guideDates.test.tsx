import { render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import LearnAiBuffaloGuide from "../learn-ai-buffalo/page";

import { guideModifiedAt, upcomingTechEvents } from "../_lib/guideDates";
import { AI_GUIDE_TEXT_REVIEWED_AT } from "../_lib/guideReviews";

import { bundledEventContext } from "@/test/publishedReads";

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-10-19T16:00:00.000Z"));
});

afterEach(() => {
  vi.useRealTimers();
});

describe("AI guide dates", () => {
  it("dates a guide by the later of its text review and listings check", () => {
    expect(guideModifiedAt("2026-08-24", "2026-10-23T11:28:19.282Z")).toBe(
      "2026-10-23",
    );
    expect(guideModifiedAt("2026-08-24", "2026-08-01T00:00:00Z")).toBe(
      "2026-08-24",
    );
    expect(guideModifiedAt("2026-08-24", undefined)).toBe("2026-08-24");
  });

  it("lists upcoming tech events and dates the article by them", async () => {
    const upcoming = upcomingTechEvents(bundledEventContext());
    render(await LearnAiBuffaloGuide());

    const script = document.querySelector('script[type="application/ld+json"]');
    // SAFETY: GuidePage serializes its own graph; the assertion fails if absent.
    const graph = JSON.parse(script?.textContent ?? "{}") as {
      "@graph": { "@type": string; dateModified?: string }[];
    };
    const article = graph["@graph"].find((node) => node["@type"] === "Article");
    expect(article?.dateModified).toBe(
      guideModifiedAt(
        AI_GUIDE_TEXT_REVIEWED_AT["/guides/learn-ai-buffalo"],
        upcoming.checkedAt,
      ),
    );
    for (const row of upcoming.rows) {
      expect(
        screen.getByRole("link", { name: row.name }).getAttribute("href"),
      ).toBe(row.path);
    }
    expect(upcoming.rows.length).toBeLessThanOrEqual(8);
  });
});
