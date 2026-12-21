import { describe, expect, it } from "vitest";

import {
  offeringFieldsSchema,
  offeringIsPublishable,
  offeringSchema,
} from "./offeringContracts";

const job = {
  title: "Welding Apprentice",
  kind: "job" as const,
  description: "Learn on the floor.",
  audience: "",
  action: "Apply" as const,
  url: "https://example.org/apply",
  deadline: null,
  maintainerId: null,
};

const event = {
  ...job,
  title: "Demo Day",
  kind: "event" as const,
  action: "Register" as const,
};

describe("an Offering's fields", () => {
  it("accepts an Offering written before pay, place and time existed", () => {
    expect(offeringFieldsSchema.safeParse(event).success).toBe(true);
    expect(
      offeringSchema.safeParse({
        ...job,
        id: "a",
        organizationId: "organization:one",
        state: "published",
        revision: 1,
        createdAt: "2026-09-01T00:00:00.000Z",
        updatedAt: "2026-09-01T00:00:00.000Z",
        publishedAt: "2026-09-01T00:00:00.000Z",
        publishedFields: job,
        clicks: 0,
      }).success,
    ).toBe(true);
  });

  it("asks a job for its pay, or the one reason it states none", () => {
    expect(offeringFieldsSchema.safeParse(job).success).toBe(false);
    expect(
      offeringFieldsSchema.safeParse({
        ...job,
        payException: "under_four_employees",
      }).success,
    ).toBe(true);
    expect(
      offeringFieldsSchema.safeParse({ ...job, pay: "Paid by commission" })
        .success,
    ).toBe(true);
  });

  it("lets a job, and only a job, take applications by email or phone", () => {
    const paid = { ...job, pay: "$20 an hour", url: null };
    expect(offeringFieldsSchema.safeParse(paid).success).toBe(false);
    expect(
      offeringFieldsSchema.safeParse({
        ...paid,
        applyEmail: "Jobs@shop.example",
      }).data?.applyEmail,
    ).toBe("jobs@shop.example");
    expect(
      offeringFieldsSchema.safeParse({ ...paid, applyPhone: "(716) 555-0142" })
        .success,
    ).toBe(true);
    expect(
      offeringFieldsSchema.safeParse({ ...paid, applyPhone: "555-0142" })
        .success,
    ).toBe(false);
    expect(
      offeringFieldsSchema.safeParse({
        ...event,
        url: null,
        applyEmail: "jobs@shop.example",
      }).success,
    ).toBe(false);
  });

  it("keeps pay exactly as typed, trimmed, and only for a job", () => {
    const parsed = offeringFieldsSchema.parse({
      ...job,
      pay: "  $22 - $26 an hour ",
      location: " Buffalo, NY ",
    });
    expect(parsed.pay).toBe("$22 - $26 an hour");
    expect(parsed.location).toBe("Buffalo, NY");
    expect(
      offeringFieldsSchema.safeParse({ ...event, pay: "$5" }).success,
    ).toBe(false);
    expect(
      offeringFieldsSchema.safeParse({ ...job, pay: "x".repeat(121) }).success,
    ).toBe(false);
    expect(offeringFieldsSchema.safeParse({ ...job, pay: " " }).success).toBe(
      false,
    );
  });

  it("takes a start, end and venue for an event only", () => {
    const parsed = offeringFieldsSchema.parse({
      ...event,
      startsAt: "2026-12-10T18:00:00-05:00",
      endsAt: "2026-12-10T20:00:00-05:00",
      venue: "Pitch Hall",
    });
    expect(parsed.venue).toBe("Pitch Hall");
    expect(
      offeringFieldsSchema.safeParse({
        ...job,
        startsAt: "2026-12-10T18:00:00-05:00",
      }).success,
    ).toBe(false);
    expect(
      offeringFieldsSchema.safeParse({ ...event, startsAt: "next Tuesday" })
        .success,
    ).toBe(false);
  });

  it("ends an event after it starts", () => {
    expect(
      offeringFieldsSchema.safeParse({
        ...event,
        startsAt: "2026-12-10T20:00:00-05:00",
        endsAt: "2026-12-10T18:00:00-05:00",
      }).success,
    ).toBe(false);
    expect(
      offeringFieldsSchema.safeParse({
        ...event,
        endsAt: "2026-12-10T18:00:00-05:00",
      }).success,
    ).toBe(false);
  });

  it("lets an event go public only with a start", () => {
    expect(offeringIsPublishable(event)).toBe(false);
    expect(
      offeringIsPublishable({
        ...event,
        startsAt: "2026-12-10T18:00:00-05:00",
      }),
    ).toBe(true);
    expect(offeringIsPublishable(job)).toBe(true);
  });

  it("needs the link where people act on it, events included", () => {
    expect(offeringFieldsSchema.safeParse({ ...job, url: null }).success).toBe(
      false,
    );
    expect(
      offeringFieldsSchema.safeParse({ ...event, url: null }).success,
    ).toBe(false);
    expect(
      offeringFieldsSchema.safeParse({ ...event, lineup: { slotMinutes: 3 } })
        .success,
    ).toBe(false);
  });

  it("still reads an older event stored with a lineup and no link", () => {
    expect(
      offeringSchema.shape.publishedFields.safeParse({
        ...event,
        url: null,
        lineup: { slotMinutes: 3 },
      }).success,
    ).toBe(true);
  });
});
