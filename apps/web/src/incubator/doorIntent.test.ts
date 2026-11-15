import { describe, expect, it } from "vitest";

import { cohortDoorPayloadSchema, finishCohortDoor } from "./doorIntent";
import { cohortInterestId } from "./interest";

import { createFirestoreFixture } from "@/test/firestoreFixture";

const context = { uid: "ana", email: "Ana@Example.com" };
const payload = {
  communicationConsent: true,
  groups: ["startup"],
  participation: "in_person",
  name: "Ana",
  source: "open_cohorts_landing",
};
const parsed = cohortDoorPayloadSchema.parse(payload);
const path = `cohortInterest/${cohortInterestId("ana@example.com")}`;

function read(db: ReturnType<typeof createFirestoreFixture>["db"]) {
  return db.doc(path).get();
}

describe("cohort interest door intent", () => {
  it("records a confirmed signup with consent, as confirming the old email did", async () => {
    const { db } = createFirestoreFixture();
    const result = await finishCohortDoor(parsed, context, db);
    expect(result.said).toMatch(/signed up/u);
    const saved = (await read(db)).data();
    expect(saved).toMatchObject({
      email: "ana@example.com",
      status: "active",
      communicationConsent: true,
      groups: ["startup"],
      name: "Ana",
      source: "open_cohorts_landing",
      unsubscribedAt: null,
    });
    expect(saved?.["communicationConsentAt"]).toBeDefined();
  });

  it("is idempotent and only adds details the second time", async () => {
    const { db } = createFirestoreFixture();
    await finishCohortDoor(parsed, context, db);
    const again = await finishCohortDoor(
      cohortDoorPayloadSchema.parse({
        ...payload,
        exploration: "Learn to sell",
      }),
      context,
      db,
    );
    expect(again.said).toMatch(/already/u);
    expect((await read(db)).data()).toMatchObject({
      status: "active",
      exploration: "Learn to sell",
    });
  });

  it("turns a pending signup into a confirmed one", async () => {
    const { db } = createFirestoreFixture();
    await db.doc(path).set({
      email: "ana@example.com",
      status: "pending",
      communicationConsentRequested: true,
    });
    await finishCohortDoor(parsed, context, db);
    const saved = (await read(db)).data();
    expect(saved?.["status"]).toBe("active");
    expect(saved?.["communicationConsentRequested"]).toBeUndefined();
  });

  it("never re-enables an address that unsubscribed", async () => {
    const { db } = createFirestoreFixture();
    await db.doc(path).set({ status: "unsubscribed" });
    const result = await finishCohortDoor(parsed, context, db);
    expect(result.said).toMatch(/unsubscribed/u);
    expect((await read(db)).data()).toEqual({ status: "unsubscribed" });
  });

  it("saves nothing without the consent the form asks for", () => {
    expect(
      cohortDoorPayloadSchema.safeParse({
        ...payload,
        communicationConsent: false,
      }).success,
    ).toBe(false);
  });
});
