import { describe, expect, it } from "vitest";

import { FORWARDED_NEWSLETTER_HTML } from "./__fixtures__/emails";
import type { InboxRoute } from "./contracts";
import { extractInboxEvents } from "./extract";
import { sanitizeEmail } from "./sanitize";

import type { EventSourceRecord } from "@/events/schema";
import { isQuoted } from "@/services/groundedExtraction";
import { agreeableJev } from "@/test/fakeJev";

const NOW = new Date("2026-10-16T12:00:00Z");
const ROUTE: InboxRoute = {
  kind: "organization",
  organizationId: "organization:lakeside",
  organizationSlug: "lakeside-makers",
  organizationName: "Lakeside Makers",
};
const { markdown } = sanitizeEmail({
  subject: "October at the shop",
  html: FORWARDED_NEWSLETTER_HTML,
  text: null,
});

const publishedLaser: EventSourceRecord = {
  id: "lakeside-laser-cutting-basics",
  name: "Laser Cutting Basics workshop",
  eventFamily: "Lakeside Makers",
  type: "workshop",
  status: "upcoming",
  dateOrCadence: "2026-10-24 10:00 AM",
  host: "Lakeside Makers",
  venue: "100 Example Street",
  audience: "",
  sourceUrl: "https://lakeside-makers.example/events/laser",
  imagePath: null,
  imageAlt: null,
  imageSourceUrl: null,
  startDate: "2026-10-24",
  isRecurring: false,
  feedId: null,
};

describe("inbox extraction", () => {
  it("drafts pending candidates whose every field quotes the email", async () => {
    const { run } = agreeableJev();
    const extraction = await extractInboxEvents({
      markdown,
      route: ROUTE,
      now: NOW,
      run,
      published: [],
    });
    const candidates = extraction.candidates ?? [];
    expect(candidates.map((candidate) => candidate.id)).toEqual([
      "laser-cutting-basics-2026-10-24",
      "members-mixer-2026-10-29",
    ]);
    for (const candidate of candidates) {
      expect(candidate.status).toBe("pending");
      expect(candidate.record.feedId).toBeNull();
      expect(candidate.record.host).toBe("Lakeside Makers");
      for (const quote of Object.values(candidate.evidence)) {
        expect(isQuoted(quote, markdown)).toBe(true);
      }
    }
    const [laser, mixer] = candidates;
    expect(laser?.record.sourceUrl).toBe(
      "https://www.eventbrite.com/e/laser-basics-123?aff=lakeside",
    );
    expect(laser?.needsReview).toEqual([]);
    // "Members only" and no link: a reviewer decides publicness and the link.
    expect(mixer?.record.sourceUrl).toBeNull();
    expect(mixer?.needsReview).toEqual(["publicness", "link"]);
  });

  it("flags drafts that may repeat a published event", async () => {
    const { run } = agreeableJev();
    const extraction = await extractInboxEvents({
      markdown,
      route: ROUTE,
      now: NOW,
      run,
      published: [publishedLaser],
    });
    const laser = extraction.candidates?.find((candidate) =>
      candidate.id.startsWith("laser"),
    );
    expect(laser?.needsReview).toContain("duplicate");
    expect(laser?.possibleDuplicates).toEqual([
      {
        id: publishedLaser.id,
        name: publishedLaser.name,
        dateOrCadence: publishedLaser.dateOrCadence,
      },
    ]);
  });

  it("leaves the message pending without a Jev key", async () => {
    const extraction = await extractInboxEvents({
      markdown,
      route: ROUTE,
      now: NOW,
      run: null,
      published: [],
    });
    expect(extraction.candidates).toBeNull();
    expect(extraction.note).toMatch(/await an AI decision/);
  });
});
