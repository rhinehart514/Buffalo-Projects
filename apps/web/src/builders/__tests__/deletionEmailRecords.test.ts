import { describe, expect, it } from "vitest";

import { deleteEmailRecordsOf } from "@/builders/deletion";
import { createFirestoreFixture } from "@/test/firestoreFixture";

function seeded() {
  const fixture = createFirestoreFixture();
  const { seed } = fixture;
  seed("cohortInterest/ci_me", { email: "me@example.org", status: "active" });
  seed("cohortInterest/ci_them", {
    email: "them@example.org",
    status: "active",
  });
  seed("alertEmailSubscriptions/a1", {
    email: "me@example.org",
    status: "pending",
  });
  seed("alertEmailSubscriptions/a2", {
    email: "them@example.org",
    status: "active",
  });
  seed("emailDoorRequests/sent", { email: "me@example.org" });
  seed("emailDoorRequests/used", { email: null, consumedByUid: "me" });
  seed("emailDoorRequests/theirs", {
    email: "them@example.org",
    consumedByUid: "them",
  });
  return fixture;
}

describe("deleteEmailRecordsOf", () => {
  it("deletes Tuesday night sign-ups, email alerts and sign-in links kept by the address or used by the account", async () => {
    const fixture = seeded();

    await expect(
      deleteEmailRecordsOf(fixture.db, "Me@Example.org", "me"),
    ).resolves.toBe(4);

    expect([...fixture.values.keys()].sort()).toEqual([
      "alertEmailSubscriptions/a2",
      "cohortInterest/ci_them",
      "emailDoorRequests/theirs",
    ]);
  });

  it("still deletes the account's used links when the address is already gone", async () => {
    const fixture = seeded();

    await expect(deleteEmailRecordsOf(fixture.db, null, "me")).resolves.toBe(1);

    expect(fixture.values.has("emailDoorRequests/used")).toBe(false);
    expect(fixture.values.has("cohortInterest/ci_me")).toBe(true);
  });
});
