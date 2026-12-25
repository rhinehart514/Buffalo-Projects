// @vitest-environment node
import { describe, expect, it } from "vitest";

import type { OrganizationPublicProjectionV1 } from "@/organizationRecord/contracts";
import {
  createEmployerRead,
  FIRST_ASK_CREATOR,
  isRoleOpen,
  openEmployerRead,
  publishEmployerRead,
  startEmployerReadOnAsk,
  type EmployerReadDependencies,
  type FirstAskDependencies,
} from "./employerReadComposition";
import { createOrganizationAdjustments } from "./adjustments";
import { createEmployerEmailStore } from "./employerEmailStore";
import { createEmployerReadStore } from "./employerReadStore";
import { readRoleAnswers } from "./roleAnswersRead";
import { organizationRecordFixture } from "@/organizationRecord/testFixtures";

import type { JobHistory, JobHistoryRecord } from "@/jobs/history/jobHistory";
import { createExchange, listExchanges } from "@/exchanges/store";
import {
  answerPooledAsks,
  joinPool,
  listPooledAsks,
} from "@/exchanges/poolStore";
import { organizationIdentity } from "@/publicData/identity";
import { createFirestoreFixture } from "@/test/firestoreFixture";

const START = "2026-08-01T15:00:00.000Z";
const day = (n: number) => new Date(Date.parse(START) + n * 86_400_000);
const NOW = day(90);
const ACME = organizationIdentity("Acme Health").id;

const record = (listedAt: Date, title: string): JobHistoryRecord => ({
  sourceId: "acme",
  employer: "Acme Health",
  canonicalEmployer: "acme health",
  title,
  regional: true,
  sector: "healthcare",
  workMode: "onsite",
  seniority: null,
  degree: null,
  occupation: null,
  pay: null,
  intervals: [{ listedAt: listedAt.toISOString(), removedAt: null }],
});

const history: JobHistory = {
  updatedAt: NOW.toISOString(),
  snapshots: Array.from({ length: 91 }, (_, n) => day(n).toISOString()),
  jobs: {
    "acme:start": record(day(0), "Welder"),
    "acme:j1": record(day(20), "Controls Engineer"),
    "acme:j2": record(day(25), "Cook"),
    "acme:j3": record(day(88), "Driver"),
  },
};

const job = (recordId: string, title: string) => ({
  recordType: "jobs.opening" as const,
  recordId,
  title,
  href: `/jobs/${recordId}`,
  locationLabel: "Buffalo, NY",
  sourceId: "acme",
  sourceUrl: null,
  observedAt: NOW.toISOString(),
});

const projection = {
  organization: {
    id: ACME,
    slug: "acme-health",
    displayName: "Acme Health",
    canonicalWebsite: "https://www.acme.org",
  },
  jobs: [
    job("acme:j1", "Controls Engineer"),
    job("acme:j2", "Cook"),
    job("acme:j3", "Driver"),
  ],
  // SAFETY: only the fields the read uses are filled in.
} as OrganizationPublicProjectionV1;

function setup() {
  const fixture = createFirestoreFixture();
  const { db } = fixture;
  void db
    .collection("organizationsV2")
    .doc(ACME)
    .set(
      organizationRecordFixture({
        id: ACME,
        slug: "acme-health",
        displayName: "Acme Health",
      }),
    );
  let now = NOW;
  const store = createEmployerReadStore(db);
  const adjustments = createOrganizationAdjustments(db);
  const dependencies: EmployerReadDependencies = {
    store,
    roleAnswers: (organizationId, roles) =>
      readRoleAnswers(organizationId, roles, {
        adjustments,
        reads: store,
        now: () => now,
      }),
    answerRoles: async (organizationId, linkId, entries, at) => {
      await adjustments.answer(
        organizationId,
        { kind: "link", linkId },
        entries,
        at,
      );
    },
    loadPage: (slug) =>
      Promise.resolve(slug === "acme-health" ? projection : null),
    history: () => history,
    jobs: () => [],
    posted: () => Promise.resolve([]),
    pooled: (slug) => listPooledAsks(db, slug),
    tellAskers: (askIds, note, at) =>
      answerPooledAsks(askIds, note, { db, now: at }),
    now: () => now,
  };
  return {
    db,
    dependencies,
    advance: (days: number) => {
      now = new Date(now.getTime() + days * 86_400_000);
    },
  };
}

async function askAbout(
  db: ReturnType<typeof setup>["db"],
  uid: string,
  jobId: string,
) {
  const exchange = await createExchange(
    uid,
    {
      kind: "question",
      subject: "Is Controls Engineer still open?",
      with: {
        kind: "organization",
        name: "Acme Health",
        organizationSlug: "acme-health",
      },
      about: { jobId },
      sent: true,
    },
    { db, now: NOW },
  );
  await joinPool(uid, exchange, { db, now: NOW });
}

describe("an employer's reply, from link to published answer", () => {
  it("asks about what people are waiting on, then what we are least sure of, and nothing about new roles", async () => {
    const { db, dependencies } = setup();
    await askAbout(db, "u1", "acme:j1");
    await askAbout(db, "u2", "acme:j1");
    const made = await createEmployerRead(
      {
        organizationSlug: "acme-health",
        recipientEmail: "Jane@Acme.org",
        createdBy: "operator",
      },
      dependencies,
    );
    expect(made.kind).toBe("created");
    if (made.kind !== "created") {
      return;
    }
    expect(made.link.questions.map((question) => question.key)).toEqual([
      "controls engineer",
      "cook",
    ]);
    expect(made.link.questions[0]).toMatchObject({
      askers: 2,
      askIds: ["acme-health__acme-j1"],
    });
    expect(made.link).toMatchObject({
      siteDomain: "acme.org",
      recipientEmail: "jane@acme.org",
    });
    expect(made.asked).toBe(2);
    expect(made.optional).toBe(0);
  });

  it("opens one screen from the link, notes it was opened, and never shows who asked", async () => {
    const { db, dependencies } = setup();
    await askAbout(db, "u1", "acme:j1");
    const made = await createEmployerRead(
      {
        organizationSlug: "acme-health",
        recipientEmail: "jane@acme.org",
        createdBy: "op",
      },
      dependencies,
    );
    if (made.kind !== "created") {
      throw new Error("expected a link");
    }
    const view = await openEmployerRead(made.token, dependencies);
    expect(view).toMatchObject({
      organizationName: "Acme Health",
      asked: 2,
      questions: [
        {
          key: "controls engineer",
          why: "People are waiting to hear · up 70 days",
        },
        { key: "cook", why: "Up 65 days" },
      ],
    });
    expect(JSON.stringify(view)).not.toMatch(/u1|exchange/u);
    expect((await dependencies.store.recent())[0]?.link.firstOpenedAt).toBe(
      NOW.toISOString(),
    );
    expect(await openEmployerRead("x".repeat(43), dependencies)).toBeNull();
  });

  it("publishes answers: public and dated on the page, and told to the people who asked", async () => {
    const { db, dependencies, advance } = setup();
    await askAbout(db, "u1", "acme:j1");
    await askAbout(db, "u2", "acme:j1");
    const made = await createEmployerRead(
      {
        organizationSlug: "acme-health",
        recipientEmail: "jane@acme.org",
        createdBy: "op",
      },
      dependencies,
    );
    if (made.kind !== "created") {
      throw new Error("expected a link");
    }
    // Nothing is public, and nobody has heard, until Publish.
    expect((await dependencies.store.publicAnswers(ACME, NOW)).size).toBe(0);
    expect((await listExchanges("u1", db))[0]?.moves.at(-1)?.by).not.toBe(
      "them",
    );

    advance(1);
    const published = await publishEmployerRead(
      made.token,
      { "controls engineer": "still_hiring", cook: "filled" },
      dependencies,
    );
    expect(published.kind).toBe("published");
    expect(
      published.kind === "published" && published.view.questions[0],
    ).toMatchObject({
      answer: "still_hiring",
    });
    for (const uid of ["u1", "u2"]) {
      expect((await listExchanges(uid, db))[0]?.moves.at(-1)).toMatchObject({
        by: "them",
        via: "link",
        did: "answered",
        note: "Still hiring.",
      });
    }
    expect(
      [
        ...(await dependencies.store.publicAnswers(ACME, day(92))).keys(),
      ].sort(),
    ).toEqual(["controls engineer", "cook"]);

    // Changing the answer changes the page; the people who asked keep what they were told.
    advance(1);
    await publishEmployerRead(
      made.token,
      { "controls engineer": "filled" },
      dependencies,
    );
    expect(
      (await dependencies.store.publicAnswers(ACME, day(93))).get(
        "controls engineer",
      )?.answer,
    ).toBe("filled");
    // The answer lives on the role itself, where the team's page reads it.
    const onRoles = await dependencies.roleAnswers(ACME, projection.jobs);
    expect(onRoles.byRecord.get("acme:j1")).toMatchObject({
      answer: "filled",
      via: "link",
    });
    expect(onRoles.byRecord.get("acme:j2")?.answer).toBe("filled");
    expect((await listExchanges("u1", db))[0]?.moves.at(-1)?.note).toBe(
      "Still hiring.",
    );
  });

  it("does not ask again about a role answered lately, and says there is nothing to ask when there is not", async () => {
    const { dependencies } = setup();
    const input = {
      organizationSlug: "acme-health",
      recipientEmail: "jane@acme.org",
      createdBy: "op",
    };
    const first = await createEmployerRead(input, dependencies);
    if (first.kind !== "created") {
      throw new Error("expected a link");
    }
    await publishEmployerRead(
      first.token,
      { "controls engineer": "filled", cook: "filled" },
      dependencies,
    );
    expect((await createEmployerRead(input, dependencies)).kind).toBe(
      "nothing-to-ask",
    );
    expect(
      (
        await createEmployerRead(
          { ...input, organizationSlug: "nobody" },
          dependencies,
        )
      ).kind,
    ).toBe("no-organization");
  });

  it("closes a link that is revoked or expired", async () => {
    const { dependencies } = setup();
    const made = await createEmployerRead(
      {
        organizationSlug: "acme-health",
        recipientEmail: "jane@acme.org",
        createdBy: "op",
      },
      dependencies,
    );
    if (made.kind !== "created") {
      throw new Error("expected a link");
    }
    const [{ id }] = await dependencies.store.recent();
    await dependencies.store.revoke(id!);
    expect(
      (await publishEmployerRead(made.token, { cook: "filled" }, dependencies))
        .kind,
    ).toBe("closed");
    expect(await openEmployerRead(made.token, dependencies)).toBeNull();

    const other = setup();
    const again = await createEmployerRead(
      {
        organizationSlug: "acme-health",
        recipientEmail: "jane@acme.org",
        createdBy: "op",
      },
      other.dependencies,
    );
    if (again.kind !== "created") {
      throw new Error("expected a link");
    }
    other.advance(31);
    expect(await openEmployerRead(again.token, other.dependencies)).toBeNull();
  });
});

describe("the first ask about a role", () => {
  function firstAsk(contacts: readonly string[], sending: boolean) {
    const base = setup();
    const sent: { to: string; path: string }[] = [];
    const dependencies: FirstAskDependencies = {
      ...base.dependencies,
      contacts: () => Promise.resolve(contacts),
      deliver: (input) => {
        sent.push({ to: input.to, path: input.path });
        return Promise.resolve("sent");
      },
      sending: () => sending,
      emails: createEmployerEmailStore(base.db),
    };
    return { ...base, dependencies, sent };
  }

  it("makes the reply link for whoever holds the page, and emails it only with sending on", async () => {
    const off = firstAsk(["jane@acme.org"], false);
    await askAbout(off.db, "u1", "acme:j1");
    expect(
      await startEmployerReadOnAsk(
        { organizationSlug: "acme-health", jobId: "acme:j1" },
        off.dependencies,
      ),
    ).toEqual({
      kind: "made",
      recipientEmail: "jane@acme.org",
      delivery: "off",
    });
    expect(off.sent).toEqual([]);
    const [made] = await off.dependencies.store.recent();
    expect(made?.link).toMatchObject({
      createdBy: FIRST_ASK_CREATOR,
      recipientEmail: "jane@acme.org",
    });

    const on = firstAsk(["jane@acme.org"], true);
    await askAbout(on.db, "u1", "acme:j1");
    await startEmployerReadOnAsk(
      { organizationSlug: "acme-health", jobId: "acme:j1" },
      on.dependencies,
    );
    expect(on.sent).toHaveLength(1);
    expect(on.sent[0]).toMatchObject({ to: "jane@acme.org" });
    expect(on.sent[0]?.path).toMatch(/^\/ask\/[A-Za-z0-9_-]{43}$/u);
  });

  it("asks once: a second asker waits on the link already out", async () => {
    const { db, dependencies, sent } = firstAsk(["jane@acme.org"], true);
    await askAbout(db, "u1", "acme:j1");
    const input = { organizationSlug: "acme-health", jobId: "acme:j1" };
    await startEmployerReadOnAsk(input, dependencies);
    await askAbout(db, "u2", "acme:j1");
    expect((await startEmployerReadOnAsk(input, dependencies)).kind).toBe(
      "already-asked",
    );
    expect(sent).toHaveLength(1);
  });

  it("leaves a page nobody holds to the operator, and says a closed role is closed", async () => {
    const { db, dependencies } = firstAsk([], true);
    await askAbout(db, "u1", "acme:j1");
    expect(
      (
        await startEmployerReadOnAsk(
          { organizationSlug: "acme-health", jobId: "acme:j1" },
          dependencies,
        )
      ).kind,
    ).toBe("no-contact");
    expect(await dependencies.store.recent()).toEqual([]);
    expect(
      (
        await startEmployerReadOnAsk(
          { organizationSlug: "acme-health", jobId: "acme:gone" },
          dependencies,
        )
      ).kind,
    ).toBe("closed");
    expect(
      await isRoleOpen(
        { organizationSlug: "acme-health", jobId: "acme:gone" },
        dependencies,
      ),
    ).toBe(false);
    expect(
      await isRoleOpen(
        { organizationSlug: "acme-health", jobId: "acme:j1" },
        dependencies,
      ),
    ).toBe(true);
    expect(
      await isRoleOpen(
        { organizationSlug: "nobody", jobId: "acme:j1" },
        dependencies,
      ),
    ).toBeNull();
  });
});
