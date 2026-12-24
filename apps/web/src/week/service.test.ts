// @vitest-environment node
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { readWeek, weekDocId } from "./service";

import type { Auth } from "firebase-admin/auth";

import { PUBLISHED_JOBS_SNAPSHOT } from "@/jobs/publishedSnapshot";
import * as organizations from "@/lib/organizationRecordSync";
import { adminDb } from "@/services/firebaseAdmin";
import { createFirestoreFixture } from "@/test/firestoreFixture";

const NOW = new Date(PUBLISHED_JOBS_SNAPSHOT.generatedAt);
const live = PUBLISHED_JOBS_SNAPSHOT.jobs.find((job) => job.id)!;
const fixture = createFirestoreFixture();

beforeEach(() => {
  Object.defineProperty(adminDb, "collection", {
    configurable: true,
    value: (path: string) => fixture.db.collection(path),
  });
  vi.spyOn(organizations, "ensureOrganizationRecord").mockResolvedValue();
});
afterEach(() => {
  vi.restoreAllMocks();
  Reflect.deleteProperty(adminDb, "collection");
});

const application = (jobId: string, employer: string) =>
  fixture.seed(`builders/ana/applications/${weekDocId(jobId)}`, {
    jobId,
    title: "Engineer",
    employer,
    href: `/jobs/engineer-${jobId}`,
    openedAt: "2026-10-10T12:00:00.000Z",
    payAtOpen: null,
    spansAtOpen: 1,
    answer: "applied",
    answeredAt: null,
  });
const saved = (id: string, organization: string, over = {}) =>
  fixture.seed(`builders/ana/savedOpportunities/${id}`, {
    kind: "event",
    title: "Open night",
    organization,
    summary: "",
    location: "",
    facts: ["Fri 6 PM"],
    href: `/events/${id}`,
    savedAt: "2026-10-10T12:00:00.000Z",
    projectId: null,
    note: "",
    ...over,
  });

// SAFETY: nothing the week reads here touches sign-in.
const week = () => readWeek(fixture.db, {} as Auth, "ana", NOW);

it("keeps an opted-out employer out of the applications and saves an agent reads", async () => {
  application("floe-1", "Floe");
  application("other-1", "Fixture Works");
  application(live.id!, live.employer!);
  saved("event:floe-night", "Hosted by Floe");
  saved("event:other-night", "Hosted by Northland");
  const view = await week();
  expect(JSON.stringify(view)).not.toMatch(/floe/iu);
  // Nothing says the unknown one closed; the listed one is still open.
  expect(
    view.applications.map(({ jobId, posting }) => [jobId, posting.state]),
  ).toEqual(
    expect.arrayContaining([
      ["other-1", "unchecked"],
      [live.id, "open"],
    ]),
  );
  expect(view.savedChanges).toMatchObject([
    { id: "event:other-night", change: "unchecked", seenAt: null },
  ]);
});

it("says a saved event whose day has passed is gone, not that it can't be checked", async () => {
  saved("event:other-night", "Hosted by Northland", { date: "2026-10-12" });
  expect((await week()).savedChanges).toMatchObject([
    { id: "event:other-night", change: "gone" },
  ]);
});
