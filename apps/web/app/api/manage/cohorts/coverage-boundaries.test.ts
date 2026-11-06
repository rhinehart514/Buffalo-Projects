import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { createFirestoreCohortRepository } from "@/cohorts/repository";
import { createCohortSpaceRequests } from "@/composition/cohortSpaceRequests";
import { adminAuth, adminDb } from "@/services/firebaseAdmin";
import { spaceRecordFixture } from "@/spaces/testFixtures";
import { createFirestoreFixture } from "@/test/firestoreFixture";

import { GET as publicCohort } from "../../cohorts/[cohortId]/public/route";
import { GET as exportCohort } from "./[cohortId]/export/route";
import {
  GET as invitations,
  POST as invite,
} from "./[cohortId]/invitations/route";
import { DELETE as revoke } from "./[cohortId]/invitations/[invitationId]/route";
import { POST as leave } from "./[cohortId]/leave/route";
import { GET as meetings, POST as schedule } from "./[cohortId]/meetings/route";
import { PATCH as editMeeting } from "./[cohortId]/meetings/[meetingId]/route";
import {
  GET as sessions,
  POST as publish,
  DELETE as unpublish,
} from "./[cohortId]/sessions/route";
import {
  GET as spaceRequests,
  POST as requestSpace,
} from "./[cohortId]/space-requests/route";
import { DELETE as cancelSpace } from "./[cohortId]/space-requests/[requestId]/route";
import {
  GET as work,
  POST as share,
  DELETE as withdraw,
} from "./[cohortId]/work/route";

const now = "2026-11-05T12:00:00.000Z";
const bindings = [
  [adminAuth, "verifyIdToken"],
  [adminDb, "collection"],
  [adminDb, "collectionGroup"],
  [adminDb, "runTransaction"],
] as const;
const originals = bindings.map(([target, key]) =>
  Object.getOwnPropertyDescriptor(target, key),
);
let fixture: ReturnType<typeof createFirestoreFixture>;
let repository: ReturnType<typeof createFirestoreCohortRepository>;
let subject = "host";
let verified = true;
const context = (extra = {}) => ({
  params: Promise.resolve({
    cohortId: "coverage-cohort",
    invitationId: "missing",
    meetingId: "missing",
    requestId: "missing",
    ...extra,
  }),
});
function request<Body>(
  method = "GET",
  body?: Body,
  query = "",
  authenticated = true,
) {
  return new Request(
    `https://example.org/api/manage/cohorts/coverage-cohort${query}`,
    {
      method,
      headers: authenticated
        ? {
            Authorization: "Bearer fixture",
            "Content-Type": "application/json",
          }
        : {},
      body: body ? JSON.stringify(body) : undefined,
    },
  );
}
async function revision() {
  return (await repository.getCohort("coverage-cohort"))!.revision;
}
async function expectPrivate(response: Response, status: number) {
  expect(response.status).toBe(status);
  expect(response.headers.get("cache-control")).toBe("private, no-store");
  return response.json();
}
const meeting = {
  schemaVersion: 1,
  title: "Private working session",
  startsAt: "2099-01-01T10:00:00.000Z",
  endsAt: "2099-01-01T12:00:00.000Z",
  provider: "external",
  meetingUrl: "https://example.org/private-meeting-secret",
  location: null,
  agenda: "Private agenda",
};
const spaceInput = {
  schemaVersion: 1 as const,
  spaceId: "space:one",
  requestedWindow: { startsAt: meeting.startsAt, endsAt: meeting.endsAt },
  approximateGroupSize: 8,
  requiredAccessOrEquipment: ["Step-free entry"],
  purposeSummary: "Continue building together",
  contact: { name: "Host", address: "host@example.org" },
  expiresAt: null,
};

beforeEach(async () => {
  fixture = createFirestoreFixture();
  repository = createFirestoreCohortRepository(fixture.db);
  subject = "host";
  verified = true;
  Object.defineProperty(adminAuth, "verifyIdToken", {
    configurable: true,
    value: async () => ({
      uid: subject,
      email: `${subject}@example.org`,
      email_verified: verified,
    }),
  });
  for (const method of [
    "collection",
    "collectionGroup",
    "runTransaction",
  ] as const) {
    Object.defineProperty(adminDb, method, {
      configurable: true,
      value: fixture.db[method],
    });
  }
  await repository.createCohort(
    {
      schemaVersion: 1,
      id: "coverage-cohort",
      name: "Coverage builders",
      purpose: "Build together",
      cadence: null,
      convenerSubjectId: "host",
    },
    { actorSubjectId: "host", reason: "Create", now },
  );
  fixture.seed("spacesV2/space:one", spaceRecordFixture());
});
afterEach(() => {
  bindings.forEach(([target, key], index) => {
    const descriptor = originals[index];
    if (descriptor) {
      Object.defineProperty(target, key, descriptor);
    } else {
      Reflect.deleteProperty(target, key);
    }
  });
});

describe("Cohort management real repository boundaries", () => {
  it("requires authentication for private reads and writes", async () => {
    for (const handler of [
      exportCohort,
      invitations,
      meetings,
      sessions,
      spaceRequests,
      work,
    ]) {
      expect(
        await expectPrivate(
          await handler(request("GET", undefined, "", false), context()),
          401,
        ),
      ).toEqual({ error: "Authentication required" });
    }
    for (const handler of [
      invite,
      leave,
      schedule,
      publish,
      requestSpace,
      share,
    ]) {
      await expectPrivate(
        await handler(request("POST", {}, "", false), context()),
        401,
      );
    }
    await expectPrivate(
      await revoke(
        request("DELETE", {}, "", false),
        context({ invitationId: "missing" }),
      ),
      401,
    );
    await expectPrivate(
      await editMeeting(
        request("PATCH", {}, "", false),
        context({ meetingId: "missing" }),
      ),
      401,
    );
    await expectPrivate(
      await cancelSpace(
        request("DELETE", {}, "", false),
        context({ requestId: "missing" }),
      ),
      401,
    );
    await expectPrivate(
      await unpublish(request("DELETE", {}, "", false), context()),
      401,
    );
    await expectPrivate(
      await withdraw(request("DELETE", {}, "", false), context()),
      401,
    );
  });

  it("conceals membership and public summaries from strangers", async () => {
    subject = "stranger";
    for (const handler of [
      exportCohort,
      invitations,
      meetings,
      sessions,
      spaceRequests,
      work,
    ]) {
      expect(
        await expectPrivate(await handler(request(), context()), 404),
      ).toEqual({ error: "Cohort is unavailable" });
    }
    const hidden = await publicCohort(request(), context());
    expect(hidden.status).toBe(404);
    expect(await hidden.json()).toEqual({ error: "Cohort is unavailable" });
  });

  it("returns a deliberately small public summary without private identity or meeting links", async () => {
    await repository.createMeeting(
      "coverage-cohort",
      { ...meeting, schemaVersion: 1, id: "session", provider: "external" },
      {
        actorSubjectId: "host",
        expectedRevision: 1,
        reason: "Schedule",
        now,
      },
    );
    const cohort = await repository.getCohort("coverage-cohort");
    fixture.seed("cohortsV2/coverage-cohort", {
      ...cohort,
      lifecycle: "active",
      visibility: "public-summary",
      slug: "coverage-builders",
    });
    const response = await publicCohort(request(), context());
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body).toMatchObject({
      ok: true,
      data: { name: "Coverage builders" },
    });
    expect(JSON.stringify(body)).not.toMatch(
      /host@example|convenerSubjectId|private-meeting-secret|Private agenda/,
    );
  });

  it("issues a token once, redacts its digest, rejects stale revocation, and persists revocation", async () => {
    const created = await expectPrivate(
      await invite(
        request("POST", {
          expectedRevision: 1,
          invitedAddress: " MEMBER@example.org ",
          intendedRole: "participant",
          expiresAt: "2099-01-01T00:00:00Z",
        }),
        context(),
      ),
      201,
    );
    expect(created.data.token).toEqual(expect.any(String));
    expect(created.data.invitation.invitedAddress).toBe("member@example.org");
    expect(created.data.invitation).not.toHaveProperty("tokenHash");
    const id = created.data.invitation.id;
    const persisted = await repository.listInvitations("coverage-cohort");
    expect(persisted[0]?.tokenHash).not.toBe(created.data.token);
    const listed = await expectPrivate(
      await invitations(request(), context()),
      200,
    );
    expect(listed.data).toHaveLength(1);
    expect(JSON.stringify(listed)).not.toContain(persisted[0]!.tokenHash);
    await expectPrivate(
      await revoke(
        request("DELETE", { expectedRevision: 1 }),
        context({ invitationId: id }),
      ),
      409,
    );
    expect(
      (await repository.listInvitations("coverage-cohort"))[0]?.status,
    ).toBe("pending");
    const revoked = await expectPrivate(
      await revoke(
        request("DELETE", { expectedRevision: await revision() }),
        context({ invitationId: id }),
      ),
      200,
    );
    expect(revoked.data.status).toBe("revoked");
    expect(
      (await repository.listInvitations("coverage-cohort"))[0]?.status,
    ).toBe("revoked");
  });

  it("creates and edits private meetings and rejects malformed updates without writes", async () => {
    const created = await expectPrivate(
      await schedule(
        request("POST", { ...meeting, expectedRevision: 1 }),
        context(),
      ),
      201,
    );
    expect(created.data.meetingUrl).toBe(meeting.meetingUrl);
    const id = created.data.id;
    const edited = await expectPrivate(
      await editMeeting(
        request("PATCH", {
          title: "Revised session",
          expectedRevision: await revision(),
        }),
        context({ meetingId: id }),
      ),
      200,
    );
    expect(edited.data.title).toBe("Revised session");
    const completed = await expectPrivate(
      await editMeeting(
        request("PATCH", {
          status: "completed",
          expectedRevision: await revision(),
        }),
        context({ meetingId: id }),
      ),
      200,
    );
    expect(completed.data.status).toBe("completed");
    const before = await revision();
    await expectPrivate(
      await editMeeting(
        request("PATCH", { status: "invented", expectedRevision: before }),
        context({ meetingId: id }),
      ),
      400,
    );
    expect(await revision()).toBe(before);
    const listed = await expectPrivate(
      await meetings(request(), context()),
      200,
    );
    expect(listed.data).toEqual([
      expect.objectContaining({
        id,
        title: "Revised session",
        status: "completed",
        meetingUrl: meeting.meetingUrl,
      }),
    ]);
    expect((await repository.listMeetings("coverage-cohort"))[0]?.status).toBe(
      "completed",
    );
  });

  it("publishes and withdraws only an authorized upcoming session", async () => {
    const created = await expectPrivate(
      await schedule(
        request("POST", { ...meeting, expectedRevision: 1 }),
        context(),
      ),
      201,
    );
    const cohort = await repository.getCohort("coverage-cohort");
    fixture.seed("cohortsV2/coverage-cohort", {
      ...cohort,
      lifecycle: "active",
      visibility: "public-summary",
      slug: "coverage-builders",
    });
    const input = {
      meetingId: created.data.id,
      description: "Public invitation",
      registrationUrl: "https://example.org/register",
      spaceId: null,
      spaceRequestId: null,
    };
    subject = "stranger";
    await expectPrivate(await publish(request("POST", input), context()), 404);
    expect(
      (
        await fixture.db
          .collection("cohortsV2")
          .doc("coverage-cohort")
          .collection("sessionPublications")
          .get()
      ).empty,
    ).toBe(true);
    subject = "host";
    expect(
      await expectPrivate(
        await publish(request("POST", input), context()),
        200,
      ),
    ).toMatchObject({ data: { published: true } });
    expect(
      (await expectPrivate(await sessions(request(), context()), 200)).data,
    ).toEqual([input]);
    expect(
      fixture.values.get(
        `cohortsV2/coverage-cohort/sessionPublications/${input.meetingId}`,
      ),
    ).toEqual(input);
    expect(
      await expectPrivate(
        await unpublish(
          request("DELETE", { meetingId: input.meetingId }),
          context(),
        ),
        200,
      ),
    ).toMatchObject({ data: { withdrawn: true } });
    expect(
      fixture.values.has(
        `cohortsV2/coverage-cohort/sessionPublications/${input.meetingId}`,
      ),
    ).toBe(false);
  });

  it("shares only selected work, exports it without authority fields, and lets the author withdraw", async () => {
    const contribution = {
      id: "6239bd13-3bdd-4d55-ab4c-396f6ddcc021",
      title: "Reviewed work",
      authorName: "Host",
      body: "Selected text",
      kind: "ask",
      url: null,
      meetingId: null,
    };
    await expectPrivate(
      await share(request("POST", contribution), context()),
      201,
    );
    const listed = await expectPrivate(await work(request(), context()), 200);
    expect(listed.data).toEqual([
      expect.objectContaining({ title: contribution.title, canWithdraw: true }),
    ]);
    expect(listed.data[0]).not.toHaveProperty("subjectId");
    const response = await exportCohort(request(), context());
    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(response.headers.get("content-disposition")).toBe(
      'attachment; filename="cohort-coverage-cohort-export.json"',
    );
    const exported = await response.json();
    expect(exported.exportedRole).toBe("convener");
    expect(exported.data.sharedWork).toEqual([
      expect.objectContaining({ title: contribution.title }),
    ]);
    expect(exported.data.sharedWork[0]).not.toHaveProperty("canWithdraw");
    subject = "stranger";
    await expectPrivate(
      await withdraw(
        request("DELETE", undefined, `?id=${contribution.id}`),
        context(),
      ),
      404,
    );
    expect(
      fixture.values.has(`cohortsV2/coverage-cohort/work/${contribution.id}`),
    ).toBe(true);
    subject = "host";
    await expectPrivate(
      await withdraw(
        request("DELETE", undefined, `?id=${contribution.id}`),
        context(),
      ),
      200,
    );
    expect(
      (await expectPrivate(await work(request(), context()), 200)).data,
    ).toEqual([]);
  });

  it("revokes a leaving participant's grant and subsequent private access", async () => {
    await repository.createParticipant(
      "coverage-cohort",
      {
        schemaVersion: 1,
        subjectId: "member",
        role: "participant",
        notificationPermission: "none",
        publicDisplay: { enabled: false, name: null },
      },
      {
        actorSubjectId: "host",
        expectedRevision: 1,
        reason: "Join",
        now,
      },
    );
    subject = "member";
    const result = await expectPrivate(
      await leave(
        request("POST", { expectedRevision: await revision() }),
        context(),
      ),
      200,
    );
    expect(result.data).toMatchObject({
      status: "left",
      leftAt: expect.any(String),
    });
    expect(result.data).not.toHaveProperty("subjectId");
    expect(
      (await repository.getParticipantForSubject("coverage-cohort", "member"))
        ?.status,
    ).toBe("left");
    expect(
      (await repository.listGrants("coverage-cohort")).find(
        (grant) => grant.subjectId === "member",
      )?.status,
    ).toBe("revoked");
    await expectPrivate(await meetings(request(), context()), 404);
  });

  it("keeps Space requests canonical, private and version checked through the composition adapter", async () => {
    verified = false;
    await expectPrivate(
      await requestSpace(
        request("POST", { ...spaceInput, requestId: "stable-request" }),
        context(),
      ),
      403,
    );
    verified = true;
    const created = await expectPrivate(
      await requestSpace(
        request("POST", { ...spaceInput, requestId: "stable-request" }),
        context(),
      ),
      201,
    );
    expect(created.data).toMatchObject({
      state: "requested",
      spaceId: "space:one",
    });
    expect(created.data).not.toHaveProperty("contact");
    expect(created.data).not.toHaveProperty("requesterId");
    const path = `spacesV2/space:one/useRequests/${created.data.id}`;
    expect(fixture.values.get(path)).toMatchObject({
      requesterId: "coverage-cohort",
      status: "requested",
    });
    const retry = await expectPrivate(
      await requestSpace(
        request("POST", { ...spaceInput, requestId: "stable-request" }),
        context(),
      ),
      201,
    );
    expect(retry.data.id).toBe(created.data.id);
    expect(
      (await expectPrivate(await spaceRequests(request(), context()), 200))
        .data,
    ).toEqual([created.data]);
    await expectPrivate(
      await cancelSpace(
        request("DELETE", {
          spaceId: "space:one",
          expectedUpdatedAt: "2020-01-01T00:00:00.000Z",
        }),
        context({ requestId: created.data.id }),
      ),
      409,
    );
    expect(fixture.values.get(path)?.status).toBe("requested");
    const cancelled = await expectPrivate(
      await cancelSpace(
        request("DELETE", {
          spaceId: "space:one",
          expectedUpdatedAt: created.data.updatedAt,
        }),
        context({ requestId: created.data.id }),
      ),
      200,
    );
    expect(cancelled.data.state).toBe("cancelled");
    expect(fixture.values.get(path)?.status).toBe("cancelled");
  });

  it("rejects strangers at the composition boundary before any Space write", async () => {
    const adapter = createCohortSpaceRequests();
    await expect(
      adapter.list("coverage-cohort", "stranger"),
    ).rejects.toMatchObject({ code: "unauthorized" });
    await expect(
      adapter.create({
        cohortId: "coverage-cohort",
        subjectId: "stranger",
        sourceRef: "denied",
        requestedAt: now,
        request: spaceInput,
      }),
    ).rejects.toMatchObject({ code: "unauthorized" });
    await expect(
      adapter.withdraw({
        cohortId: "coverage-cohort",
        subjectId: "stranger",
        spaceId: "space:one",
        requestId: "missing",
        expectedUpdatedAt: now,
        withdrawnAt: now,
      }),
    ).rejects.toMatchObject({ code: "unauthorized" });
    expect(
      [...fixture.values.keys()].filter((path) =>
        path.includes("/useRequests/"),
      ),
    ).toEqual([]);
  });

  it("rejects malformed commands without mutating the Cohort", async () => {
    for (const handler of [
      invite,
      leave,
      schedule,
      publish,
      requestSpace,
      share,
    ]) {
      await expectPrivate(await handler(request("POST", {}), context()), 400);
    }
    await expectPrivate(
      await revoke(request("DELETE", {}), context({ invitationId: "missing" })),
      400,
    );
    await expectPrivate(
      await cancelSpace(
        request("DELETE", {}),
        context({ requestId: "missing" }),
      ),
      400,
    );
    await expectPrivate(await unpublish(request("DELETE", {}), context()), 400);
    expect(await revision()).toBe(1);
  });
});
