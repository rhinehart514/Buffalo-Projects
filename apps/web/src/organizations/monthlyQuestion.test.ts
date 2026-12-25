// @vitest-environment node
import { describe, expect, it } from "vitest";

import { createOrganizationAdjustments } from "./adjustments";
import type { OrganizationPublicProjectionV1 } from "@/organizationRecord/contracts";
import { createEmployerEmailStore } from "./employerEmailStore";
import {
  openEmployerRead,
  publishEmployerRead,
  type FirstAskDependencies,
} from "./employerReadComposition";
import { createEmployerReadStore } from "./employerReadStore";
import { keptOrganizations } from "./keptOrganizations";
import {
  askEmployers,
  monthlyQuestionSending,
  type MonthlyQuestionDependencies,
} from "./monthlyQuestion";
import { offeringSchema } from "@/organizationRecord/offeringContracts";
import { createOrganizationOfferings } from "./offerings";
import { isListed, postedJobRecordId } from "@/organizationRecord/postedJobs";
import { readRoleAnswers } from "./roleAnswersRead";
import {
  organizationGrantFixture,
  organizationRecordFixture,
} from "@/organizationRecord/testFixtures";

import { createFirestoreFixture } from "@/test/firestoreFixture";

const POSTED = "2026-12-21T15:00:00.000Z";
const JOB = "6f1b1c3e-3f43-4c55-9d5e-0c4b9f7a2d10";
const diner = organizationRecordFixture({
  id: "organization:diner",
  slug: "lakeside-diner",
  displayName: "Lakeside Diner",
});

type Delivered = Parameters<FirstAskDependencies["deliver"]>[0];

/** One diner with one job posted on Dec 21, and a clock to move. */
async function setup() {
  const { db } = createFirestoreFixture();
  const root = db.doc(`organizationsV2/${diner.id}`);
  await root.set(diner);
  await root
    .collection("grants")
    .doc("g1")
    .set(organizationGrantFixture({ id: "g1", organizationId: diner.id }));
  const fields = {
    title: "Line Cook",
    kind: "job" as const,
    description: "Breakfast shift.",
    audience: "",
    action: "Apply",
    url: null,
    applyEmail: "jobs@lakesidediner.example",
    deadline: null,
    maintainerId: null,
  };
  await root
    .collection("offerings")
    .doc(JOB)
    .set(
      offeringSchema.parse({
        ...fields,
        id: JOB,
        organizationId: diner.id,
        state: "published",
        revision: 2,
        createdAt: POSTED,
        updatedAt: POSTED,
        publishedAt: POSTED,
        publishedFields: fields,
        clicks: 0,
      }),
    );

  let now = new Date(POSTED);
  let on = true;
  let outcome: "sent" | "failed" = "sent";
  const sent: Delivered[] = [];
  const refreshed: string[] = [];
  const offerings = createOrganizationOfferings(db);
  const adjustments = createOrganizationAdjustments(db);
  const store = createEmployerReadStore(db);
  const emails = createEmployerEmailStore(db);
  const recordId = postedJobRecordId(diner.id, JOB);
  const dependencies: MonthlyQuestionDependencies = {
    store,
    emails,
    posted: (id) => offerings.posted(id, now),
    roleAnswers: (id, roles) =>
      readRoleAnswers(id, roles, {
        adjustments,
        reads: store,
        now: () => now,
      }),
    answerRoles: async (id, linkId, entries, at) => {
      await adjustments.answer(id, { kind: "link", linkId }, entries, at);
    },
    // The page lists the job only while it is listed anywhere.
    loadPage: async () => {
      const jobs = (await offerings.posted(diner.id, now)).filter(isListed);
      return {
        organization: diner,
        jobs: jobs.map((job) => ({
          recordType: "jobs.opening" as const,
          recordId: job.recordId,
          title: job.offering.title,
          href: "/jobs/line-cook",
          locationLabel: "Buffalo, NY",
          sourceId: `organization:${diner.id}`,
          sourceUrl: null,
          observedAt: now.toISOString(),
        })),
        // SAFETY: only the fields the read uses are filled in.
      } as OrganizationPublicProjectionV1;
    },
    history: () => null,
    jobs: () => [],
    pooled: () => Promise.resolve([]),
    tellAskers: () => Promise.resolve(),
    now: () => now,
    contacts: () => Promise.resolve(["olive@lakesidediner.example"]),
    deliver: (input) => {
      sent.push(input);
      return Promise.resolve(outcome);
    },
    sending: () => on,
    kept: () => keptOrganizations(db),
    markAsked: (id, ids, at) => offerings.markAsked(id, ids, at),
    refresh: ({ id }) => refreshed.push(id),
  };
  return {
    db,
    dependencies,
    emails,
    refreshed,
    sent,
    recordId,
    adjustments,
    ask: () => askEmployers(dependencies),
    onDay: (day: number) => {
      now = new Date(Date.parse(POSTED) + day * 86_400_000);
    },
    standing: async () => (await dependencies.posted(diner.id))[0]?.standing,
    switchTo: (value: boolean) => {
      on = value;
    },
    deliverAs: (value: typeof outcome) => {
      outcome = value;
    },
    token: () => sent.at(-1)!.path.replace("/ask/", ""),
  };
}

describe("a posted job, month by month", () => {
  it("is asked about at 30 days, comes down at 37, and one tap puts it back", async () => {
    const t = await setup();
    t.onDay(29);
    expect(await t.ask()).toMatchObject({ sent: 0, nothing: 1 });
    expect(t.sent).toEqual([]);

    t.onDay(30);
    expect(await t.ask()).toMatchObject({ sent: 1 });
    expect(t.sent[0]?.monthly).toEqual({
      roles: 1,
      comingDown: ["Line Cook"],
      on: "2027-01-27T15:00:00.000Z",
    });
    expect(await t.standing()).toMatchObject({ state: "asked" });
    expect(
      (await openEmployerRead(t.token(), t.dependencies))?.questions[0]?.why,
    ).toBe("Comes down Jan 27 unless you say it’s still open.");
    // A second run the same day, or the next, asks nobody again.
    await t.ask();
    t.onDay(31);
    await t.ask();
    expect(t.sent).toHaveLength(1);

    t.onDay(37);
    expect(await t.standing()).toEqual({
      state: "down",
      at: "2027-01-27T15:00:00.000Z",
    });
    await t.ask();
    expect(t.refreshed).toEqual([diner.id]);

    // The same link still lists it, and says what an answer does.
    const view = await openEmployerRead(t.token(), t.dependencies);
    expect(view?.questions).toMatchObject([
      {
        title: "Line Cook",
        why: "Came down Jan 27. Still hiring puts it back.",
      },
    ]);
    await publishEmployerRead(
      t.token(),
      { "line cook": "still_hiring" },
      t.dependencies,
    );
    expect(await t.standing()).toMatchObject({ state: "live" });
  });

  it("filled through the link takes it down at once", async () => {
    const t = await setup();
    t.onDay(30);
    await t.ask();
    await publishEmployerRead(
      t.token(),
      { "line cook": "filled" },
      t.dependencies,
    );
    expect(await t.standing()).toMatchObject({ state: "filled" });
    t.onDay(70);
    await t.ask();
    expect(t.sent).toHaveLength(1);
  });

  it("stays up while nobody has been asked: switched off, or the email failed", async () => {
    const t = await setup();
    t.switchTo(false);
    t.onDay(90);
    await t.ask();
    expect(await t.standing()).toMatchObject({ state: "live" });

    t.switchTo(true);
    t.deliverAs("failed");
    expect(await t.ask()).toMatchObject({ failed: 1 });
    expect(await t.standing()).toMatchObject({ state: "live" });
    // The month was given back, so the next run tries again.
    t.deliverAs("sent");
    expect(await t.ask()).toMatchObject({ sent: 1 });
    expect(await t.standing()).toMatchObject({ state: "asked" });
  });

  it("asks on the page, with no email, once they say stop", async () => {
    const t = await setup();
    await t.emails.setStopped(diner.id, true);
    t.onDay(30);
    expect(await t.ask()).toMatchObject({ sent: 0, "asked-on-page": 1 });
    expect(t.sent).toEqual([]);
    expect(await t.standing()).toMatchObject({ state: "asked" });
    // Starting again keeps the once-a-month count it had.
    await t.emails.setStopped(diner.id, false);
    expect(await t.emails.get(diner.id)).toMatchObject({ stoppedAt: null });
  });

  it("asks only Organizations somebody still keeps", async () => {
    const t = await setup();
    expect((await keptOrganizations(t.db)).map(({ id }) => id)).toEqual([
      diner.id,
    ]);
    await t.db.doc(`organizationsV2/${diner.id}/grants/g1`).set(
      organizationGrantFixture({
        id: "g1",
        organizationId: diner.id,
        status: "revoked",
        revokedAt: POSTED,
      }),
    );
    expect(await keptOrganizations(t.db)).toEqual([]);
  });

  it("is off unless EMPLOYER_MONTHLY_EMAILS is 1", () => {
    expect(monthlyQuestionSending({})).toBe(false);
    expect(monthlyQuestionSending({ EMPLOYER_MONTHLY_EMAILS: "true" })).toBe(
      false,
    );
    expect(monthlyQuestionSending({ EMPLOYER_MONTHLY_EMAILS: "1" })).toBe(true);
  });
});

describe("one email a month", () => {
  it("is one count whatever the email is about", async () => {
    const { emails } = await setup();
    const at = (day: number) => new Date(Date.parse(POSTED) + day * 86_400_000);
    expect(await emails.take(diner.id, at(0))).not.toBeNull();
    expect(await emails.take(diner.id, at(29))).toBeNull();
    const turn = await emails.take(diner.id, at(30));
    expect(turn).not.toBeNull();
    await turn?.release();
    expect((await emails.get(diner.id)).lastEmailedAt).toBe(POSTED);
    await emails.setStopped(diner.id, true);
    expect(await emails.take(diner.id, at(90))).toBeNull();
  });
});
