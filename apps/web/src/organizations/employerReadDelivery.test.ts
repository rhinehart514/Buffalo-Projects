// @vitest-environment node
import { describe, expect, it } from "vitest";

import {
  employerReplySending,
  organizationContacts,
  sendEmployerReadEmail,
} from "./employerReadDelivery";
import { organizationGrantFixture } from "@/organizationRecord/testFixtures";

import type { OutgoingEmail } from "@/services/mailer";
import { createFirestoreFixture } from "@/test/firestoreFixture";

const ORG = "organization:one";

async function withGrants(
  grants: ReturnType<typeof organizationGrantFixture>[],
) {
  const { db } = createFirestoreFixture();
  for (const grant of grants) {
    await db
      .collection("organizationsV2")
      .doc(ORG)
      .collection("grants")
      .doc(grant.id)
      .set(grant);
  }
  return db;
}

describe("who an Organization's reply link goes to", () => {
  it("is the people holding the page, owners first, verified emails only", async () => {
    const db = await withGrants([
      organizationGrantFixture({
        id: "g1",
        subjectId: "steward",
        role: "steward",
      }),
      organizationGrantFixture({ id: "g2", subjectId: "owner", role: "owner" }),
      organizationGrantFixture({
        id: "g3",
        subjectId: "viewer",
        role: "viewer",
      }),
      organizationGrantFixture({
        id: "g4",
        subjectId: "gone",
        role: "owner",
        status: "revoked",
        revokedAt: "2026-09-02T13:00:00.000Z",
      }),
      organizationGrantFixture({ id: "g5", subjectId: "unverified" }),
    ]);
    const emails = new Map<string, string>([
      ["steward", "sam@one.org"],
      ["owner", "olive@one.org"],
      ["viewer", "vic@one.org"],
      ["gone", "gone@one.org"],
    ]);
    expect(
      await organizationContacts(ORG, {
        db,
        emailOf: (uid) => Promise.resolve(emails.get(uid) ?? null),
      }),
    ).toEqual(["olive@one.org", "sam@one.org"]);
  });

  it("is nobody for a page no one holds", async () => {
    const db = await withGrants([]);
    expect(
      await organizationContacts(ORG, {
        db,
        emailOf: () => Promise.resolve("x@y.z"),
      }),
    ).toEqual([]);
  });
});

describe("the reply link email", () => {
  it("sends only when EMPLOYER_REPLY_EMAILS is 1", () => {
    expect(employerReplySending({})).toBe(false);
    expect(employerReplySending({ EMPLOYER_REPLY_EMAILS: "true" })).toBe(false);
    expect(employerReplySending({ EMPLOYER_REPLY_EMAILS: "1" })).toBe(true);
  });

  it("carries the link and names nobody who asked", async () => {
    const sent: OutgoingEmail[] = [];
    const outcome = await sendEmployerReadEmail(
      {
        to: "olive@one.org",
        organizationName: "One Organization",
        path: `/ask/${"a".repeat(43)}`,
        expiresAt: "2026-12-13T12:00:00.000Z",
      },
      { send: (email) => Promise.resolve(void sent.push(email)) },
    );
    expect(outcome).toBe("sent");
    expect(sent[0]?.to).toBe("olive@one.org");
    expect(sent[0]?.text).toContain(`/ask/${"a".repeat(43)}`);
    expect(sent[0]?.text).toContain("Nobody who asked is named");
  });

  it("asks what is still open, says what comes down when, and can be stopped", async () => {
    const sent: OutgoingEmail[] = [];
    await sendEmployerReadEmail(
      {
        to: "olive@one.org",
        organizationName: "One & Co",
        path: `/ask/${"a".repeat(43)}`,
        expiresAt: "2027-02-19T12:00:00.000Z",
        monthly: {
          roles: 3,
          comingDown: ["Line Cook", "Host", "Baker"],
          on: "2027-01-27T15:00:00.000Z",
        },
      },
      { send: (email) => Promise.resolve(void sent.push(email)) },
    );
    const [email] = sent;
    expect(email?.subject).toBe("Are these One & Co jobs still open?");
    expect(email?.text).toContain(
      "Line Cook, Host and 1 more come down on January 27, 2027 if we don't hear from you.",
    );
    expect(email?.html).toContain("One &amp; Co");
    const stop = `/api/ask/${"a".repeat(43)}/stop`;
    expect(email?.text).toContain(stop);
    expect(email?.headers?.["List-Unsubscribe"]).toContain(stop);
  });

  it("says when no mail provider is set up, and when sending fails", async () => {
    const input = {
      to: "olive@one.org",
      organizationName: "One",
      path: "/ask/x",
      expiresAt: "2026-12-13T12:00:00.000Z",
    };
    expect(await sendEmployerReadEmail(input, null)).toBe("not_configured");
    expect(
      await sendEmployerReadEmail(input, {
        send: () => Promise.reject(new Error("down")),
      }),
    ).toBe("failed");
  });
});
