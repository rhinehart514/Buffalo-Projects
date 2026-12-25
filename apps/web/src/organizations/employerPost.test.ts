// @vitest-environment node
import { describe, expect, it } from "vitest";

import { createOrganizationClaimRequestStore } from "./claimRequests";
import type { OrganizationRecordV1 } from "@/organizationRecord/contracts";
import { postEmployerJob, type EmployerPostDependencies } from "./employerPost";
import { createOrganizationOfferings } from "./offerings";
import { buildOrganizationPublicProjection } from "./projections";
import { createOrganizationRepository } from "@/organizationRecord/repository";
import {
  organizationGrantFixture,
  organizationRecordFixture,
} from "@/organizationRecord/testFixtures";

import { createFirestoreFixture } from "@/test/firestoreFixture";

const diner = organizationRecordFixture({
  id: "organization:diner",
  slug: "lakeside-diner",
  displayName: "Lakeside Diner",
  aliases: [],
  stewardship: "unclaimed",
  canonicalWebsite: "https://lakesidediner.example",
});
const job = {
  id: "0b0e4e1c-6a0f-4c0e-9a37-0d7f3a1c2b11",
  fields: {
    title: "Line Cook",
    kind: "job" as const,
    description: "Work the grill.",
    audience: "",
    action: "Apply" as const,
    url: null,
    applyEmail: "jobs@lakesidediner.example",
    applyPhone: null,
    pay: "$19–$22 an hour",
    payException: null,
    location: "Buffalo, NY",
    deadline: null,
    maintainerId: null,
  },
};
const post = { employer: { name: "lakeside diner", website: null }, job };
const owner = { uid: "person:owner", email: "sam@lakesidediner.example" };
const stranger = { uid: "person:other", email: "sam@gmail.com" };

async function setup(organization: OrganizationRecordV1 | null = diner) {
  const fixture = createFirestoreFixture();
  if (organization) {
    await fixture.db
      .doc(`organizationsV2/${organization.id}`)
      .set(organization);
  }
  const repository = createOrganizationRepository(fixture.db);
  const store = createOrganizationClaimRequestStore(fixture.db);
  const projection = async () => {
    const current = organization && (await repository.get(organization.id));
    if (!current || current.lifecycle !== "active") {
      return null;
    }
    return buildOrganizationPublicProjection(current, {
      readers: { listJobs: () => [], listEvents: () => [] },
    });
  };
  const dependencies: EmployerPostDependencies = {
    listPublic: async () => {
      const read = await projection();
      return read ? [read] : [];
    },
    findOrganization: async () => {
      const read = await projection();
      return { found: Boolean(read), projection: read };
    },
    repository,
    offerings: createOrganizationOfferings(fixture.db),
    store,
    admitted: () => true,
    joinTeam: () => Promise.resolve(),
    now: () => new Date("2026-12-21T15:00:00.000Z"),
  };
  const posted = async (id = diner.id) =>
    (
      await fixture.db.collection(`organizationsV2/${id}/offerings`).get()
    ).docs.map((doc) => doc.data());
  return { fixture, store, dependencies, posted };
}

describe("a job posted at /employers", () => {
  it("goes live at once for a work email, and only once when sent twice", async () => {
    const { dependencies, posted } = await setup();
    const first = await postEmployerJob(post, owner, dependencies);
    expect(first).toMatchObject({
      status: "live",
      returnTo: "/organizations/lakeside-diner",
    });
    expect(await postEmployerJob(post, owner, dependencies)).toMatchObject({
      status: "live",
    });
    const [only, ...more] = await posted();
    expect(more).toEqual([]);
    expect(only).toMatchObject({
      state: "published",
      publishedFields: {
        applyEmail: "jobs@lakesidediner.example",
        pay: "$19–$22 an hour",
      },
    });
  });

  it("waits for a person with any other email, then posts on approval", async () => {
    const { dependencies, posted, store } = await setup();
    expect(await postEmployerJob(post, stranger, dependencies)).toMatchObject({
      status: "review",
    });
    const second = {
      ...post,
      job: { ...job, id: "0b0e4e1c-6a0f-4c0e-9a37-0d7f3a1c2b12" },
    };
    await postEmployerJob(second, stranger, dependencies);
    await postEmployerJob(second, stranger, dependencies);
    expect(await posted()).toEqual([]);
    const [request, ...others] = await store.listPending();
    expect(others).toEqual([]);
    expect(request?.postings.map(({ id }) => id)).toEqual([
      job.id,
      second.job.id,
    ]);
    await store.review({
      requestId: request!.id,
      reviewerId: "admin",
      decision: "approve",
      reason: "Called the diner.",
    });
    expect((await posted()).map(({ state }) => String(state))).toEqual([
      "published",
      "published",
    ]);
  });

  it("posts nothing when the request is turned down or withdrawn", async () => {
    const { dependencies, posted, store } = await setup();
    await postEmployerJob(post, stranger, dependencies);
    await store.withdraw({
      organizationId: diner.id,
      subjectId: stranger.uid,
    });
    expect(await store.listPending()).toEqual([]);
    await postEmployerJob(post, stranger, dependencies);
    const [request] = await store.listPending();
    await store.review({
      requestId: request!.id,
      reviewerId: "admin",
      decision: "reject",
      reason: "Not with the diner.",
    });
    expect(await posted()).toEqual([]);
  });

  it("never posts to a page someone else keeps", async () => {
    const { dependencies, posted, fixture } = await setup({
      ...diner,
      stewardship: "stewarded",
    });
    await fixture.db.doc(`organizationsV2/${diner.id}/grants/grant:keeper`).set(
      organizationGrantFixture({
        id: "grant:keeper",
        organizationId: diner.id,
        subjectId: "person:keeper",
      }),
    );
    expect(await postEmployerJob(post, owner, dependencies)).toMatchObject({
      status: "held",
    });
    expect(await posted()).toEqual([]);
    expect(
      await postEmployerJob(
        post,
        { uid: "person:keeper", email: "keeper@gmail.com" },
        dependencies,
      ),
    ).toMatchObject({ status: "live" });
  });

  it("holds an employer we don't list until a person approves it", async () => {
    const { dependencies, posted, store } = await setup(null);
    const unlisted = {
      ...post,
      employer: { name: "Corner Bakery", website: "https://corner.example/" },
    };
    // Its own domain proves nothing yet: nobody has checked the website.
    expect(
      await postEmployerJob(
        unlisted,
        { uid: "person:baker", email: "sam@corner.example" },
        dependencies,
      ),
    ).toMatchObject({ status: "review" });
    const [request] = await store.listPending();
    expect(await posted(request!.organizationId)).toEqual([]);
    const { organization } = await store.review({
      requestId: request!.id,
      reviewerId: "admin",
      decision: "approve",
      reason: "Checked the bakery.",
    });
    expect(organization.lifecycle).toBe("active");
    expect(await posted(request!.organizationId)).toMatchObject([
      { state: "published" },
    ]);
  });
});
