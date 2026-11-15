import { describe, expect, it } from "vitest";

import { finishInterestDoor, interestDoorPayloadSchema } from "./doorIntent";
import { interestsFor, listInterests } from "./store";

import { createFirestoreFixture } from "@/test/firestoreFixture";

const now = new Date("2026-11-15T12:00:00.000Z");
const eventPayload = {
  target: { kind: "event", id: "e1", organizationId: "org-moog" },
  level: "notify",
  label: "Maker night",
  href: "/events/e1",
};
const payload = interestDoorPayloadSchema.parse(eventPayload);
const context = { uid: "ana", email: "ana@example.com" };

describe("interest door intent", () => {
  it("saves the interest the button would have written, unshared and without a note", async () => {
    const { db } = createFirestoreFixture();
    const result = await finishInterestDoor(payload, context, { db, now });
    expect(result.said).toMatch(/next one/u);
    const [saved] = await listInterests("ana", { db, now });
    expect(saved).toMatchObject({
      level: "notify",
      shared: false,
      note: "",
      label: "Maker night",
      href: "/events/e1",
    });
    expect(saved?.expiresAt).toBe(
      new Date(now.getTime() + 90 * 86_400_000).toISOString(),
    );
  });

  it("is idempotent: opening the link again leaves the first interest alone", async () => {
    const { db } = createFirestoreFixture();
    await finishInterestDoor(payload, context, { db, now });
    const later = new Date(now.getTime() + 10 * 86_400_000);
    const again = await finishInterestDoor(payload, context, {
      db,
      now: later,
    });
    expect(again.said).toMatch(/already/u);
    const found = await interestsFor("ana", [eventPayload.target], {
      db,
      now: later,
    });
    expect(Object.values(found)).toHaveLength(1);
    expect(Object.values(found)[0]?.createdAt).toBe(now.toISOString());
  });

  it("refuses a level the kind of thing does not take and links that leave the site", () => {
    expect(
      interestDoorPayloadSchema.safeParse({
        ...eventPayload,
        level: "follow",
      }).success,
    ).toBe(false);
    expect(
      interestDoorPayloadSchema.safeParse({
        ...eventPayload,
        href: "//evil.example",
      }).success,
    ).toBe(false);
  });
});
