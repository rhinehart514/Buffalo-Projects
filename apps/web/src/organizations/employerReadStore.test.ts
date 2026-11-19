// @vitest-environment node
import { describe, expect, it } from "vitest";

import {
  createEmployerReadStore,
  isEmployerReadToken,
} from "./employerReadStore";

import { createFirestoreFixture } from "@/test/firestoreFixture";

const NOW = new Date("2026-11-08T15:00:00.000Z");
const later = (days: number) => new Date(NOW.getTime() + days * 86_400_000);

const questions = [
  { key: "registered nurse", askIds: ["acme__rn"], askers: 2 },
  { key: "cook", askIds: [], askers: 0 },
];

async function setup(organizationId = "org:acme") {
  const fixture = createFirestoreFixture();
  const store = createEmployerReadStore(fixture.db);
  const { token, link } = await store.create({
    organizationId,
    organizationSlug: "acme",
    organizationName: "Acme Health",
    siteDomain: "acme.org",
    recipientEmail: " Recruiter@Acme.org ",
    createdBy: "operator",
    questions,
    now: NOW,
  });
  return { fixture, store, token, link };
}

describe("employer reads", () => {
  it("stores only the token's hash and opens the link until it expires", async () => {
    const { fixture, store, token, link } = await setup();
    expect(isEmployerReadToken(token)).toBe(true);
    expect(
      [...fixture.values.keys()].some((path) => path.includes(token)),
    ).toBe(false);
    expect([...fixture.values.keys()][0]).toMatch(
      /^employerReads\/[0-9a-f]{64}$/u,
    );
    expect(link).toMatchObject({
      recipientEmail: "recruiter@acme.org",
      siteDomain: "acme.org",
      published: {},
      questions,
    });
    expect(await store.open(token, { now: later(29) })).not.toBeNull();
    expect(await store.open(token, { now: later(31) })).toBeNull();
    expect(await store.open("not-a-token")).toBeNull();
    expect(await store.open("x".repeat(43))).toBeNull();
  });

  it("notes the first time it was opened, and only then", async () => {
    const { store, token } = await setup();
    expect(
      (await store.open(token, { now: later(1) }))?.firstOpenedAt,
    ).toBeNull();
    expect(
      (await store.open(token, { now: later(2), touch: true }))?.firstOpenedAt,
    ).toBe(later(2).toISOString());
    expect(
      (await store.open(token, { now: later(3), touch: true }))?.firstOpenedAt,
    ).toBe(later(2).toISOString());
  });

  it("keeps nothing public until it is published, then dates each answer", async () => {
    const { store, token } = await setup();
    expect((await store.publicAnswers("org:acme", later(1))).size).toBe(0);
    const saved = await store.publish(
      token,
      { "registered nurse": "always_open", cook: "filled" },
      later(2),
    );
    expect(
      saved.kind === "saved" && saved.changed.map((item) => item.key),
    ).toEqual(["registered nurse", "cook"]);
    expect(
      Object.fromEntries(await store.publicAnswers("org:acme", later(3))),
    ).toEqual({
      "registered nurse": { answer: "always_open", at: later(2).toISOString() },
      cook: { answer: "filled", at: later(2).toISOString() },
    });
    // Answers older than the fresh window are no longer shown.
    expect((await store.publicAnswers("org:acme", later(40))).size).toBe(0);
  });

  it("keeps an unchanged answer's date, redates a changed one, and takes one back", async () => {
    const { store, token } = await setup();
    await store.publish(
      token,
      { cook: "filled", "registered nurse": "filled" },
      later(1),
    );
    const again = await store.publish(
      token,
      { cook: "filled", "registered nurse": "still_hiring" },
      later(5),
    );
    expect(
      again.kind === "saved" && again.changed.map((item) => item.key),
    ).toEqual(["registered nurse"]);
    expect(again.kind === "saved" && again.link.published).toEqual({
      cook: { answer: "filled", at: later(1).toISOString() },
      "registered nurse": {
        answer: "still_hiring",
        at: later(5).toISOString(),
      },
    });
    expect(again.kind === "saved" && again.link.lastPublishedAt).toBe(
      later(5).toISOString(),
    );

    const withdrawn = await store.publish(token, { cook: null }, later(6));
    expect(
      withdrawn.kind === "saved" && Object.keys(withdrawn.link.published),
    ).toEqual(["registered nurse"]);
    // A role the link never asked about is ignored, and roles not named are left alone.
    const ignored = await store.publish(token, { ceo: "filled" }, later(7));
    expect(
      ignored.kind === "saved" && Object.keys(ignored.link.published),
    ).toEqual(["registered nurse"]);
    expect(ignored.kind === "saved" && ignored.changed).toEqual([]);
    expect(ignored.kind === "saved" && ignored.link.lastPublishedAt).toBe(
      later(5).toISOString(),
    );
  });

  it("shows the newest answer for a role across links, and withdraws a revoked link's", async () => {
    const { fixture, store, token } = await setup();
    await store.publish(token, { cook: "still_hiring" }, later(1));
    const second = await createEmployerReadStore(fixture.db).create({
      organizationId: "org:acme",
      organizationSlug: "acme",
      organizationName: "Acme Health",
      siteDomain: null,
      recipientEmail: "other@acme.org",
      createdBy: "operator",
      questions,
      now: later(2),
    });
    await store.publish(second.token, { cook: "filled" }, later(3));
    expect(
      (await store.publicAnswers("org:acme", later(4))).get("cook")?.answer,
    ).toBe("filled");

    const recent = await store.recent();
    expect(recent.map((item) => item.link.recipientEmail)).toEqual([
      "other@acme.org",
      "recruiter@acme.org",
    ]);
    expect(await store.revoke(recent[0]!.id, later(5))).toBe("org:acme");
    expect(await store.revoke(recent[0]!.id, later(5))).toBeNull();
    expect(
      (await store.publicAnswers("org:acme", later(6))).get("cook")?.answer,
    ).toBe("still_hiring");
  });

  it("closes a link when it is revoked or expired, and does not mix organizations", async () => {
    const { store, token } = await setup();
    const [{ id }] = await store.recent();
    expect(await store.revoke("nope")).toBeNull();
    expect(await store.revoke(id!, later(1))).toBe("org:acme");
    expect(
      (await store.publish(token, { cook: "filled" }, later(2))).kind,
    ).toBe("closed");
    expect(await store.open(token, { now: later(2) })).toBeNull();
    expect((await store.publish("bad", {}, later(2))).kind).toBe("closed");
    expect((await store.publicAnswers("org:other", later(2))).size).toBe(0);

    const fresh = await setup();
    expect(
      (await fresh.store.publish(fresh.token, { cook: "filled" }, later(31)))
        .kind,
    ).toBe("closed");
  });
});
