import { beforeEach, describe, expect, it } from "vitest";
import { createCohortRequestHandlers } from "./handler";
import { createFirestoreCohortRepository } from "@/cohorts/repository";
import { createFirestoreFixture } from "@/test/firestoreFixture";

const initialFixture = createFirestoreFixture();
const state = {
  db: initialFixture.db,
  repository: createFirestoreCohortRepository(initialFixture.db),
  subject: {
    uid: "visitor",
    email: "visitor@example.com",
    emailVerified: true,
  },
};
let handlers = createCohortRequestHandlers({
  db: state.db,
  repository: state.repository,
  authenticate: async () => state.subject,
});
const GET: typeof handlers.GET = (...args) => handlers.GET(...args);
const POST: typeof handlers.POST = (...args) => handlers.POST(...args);
const DELETE: typeof handlers.DELETE = (...args) => handlers.DELETE(...args);
const params = { params: Promise.resolve({ cohortId: "request-test" }) };
const request = (
  method = "GET",
  body?: { name: string; question: string; email?: string },
  query = "",
) =>
  new Request(
    `https://example.com/api/manage/cohorts/request-test/requests${query}`,
    {
      method,
      body: body ? JSON.stringify(body) : undefined,
      headers: { "Content-Type": "application/json" },
    },
  );
beforeEach(async () => {
  const fixture = createFirestoreFixture();
  state.db = fixture.db;
  state.repository = createFirestoreCohortRepository(fixture.db);
  state.subject = {
    uid: "visitor",
    email: "visitor@example.com",
    emailVerified: true,
  };
  handlers = createCohortRequestHandlers({
    db: state.db,
    repository: state.repository,
    authenticate: async () => state.subject,
  });
  const now = new Date().toISOString();
  const cohort = await state.repository.createCohort(
    {
      schemaVersion: 1,
      id: "request-test",
      name: "Builders",
      purpose: "Continue",
      cadence: null,
      convenerSubjectId: "host",
    },
    { actorSubjectId: "host", reason: "Test", now },
  );
  await fixture.db
    .collection("cohortsV2")
    .doc(cohort.id)
    .set({
      ...cohort,
      lifecycle: "active",
      visibility: "public-summary",
      slug: "builders",
    });
});

describe("join request permissions", () => {
  it("requires email ownership and rejects supplied identity fields", async () => {
    state.subject.emailVerified = false;
    expect(
      (await POST(request("POST", { name: "Alex", question: "Build" }), params))
        .status,
    ).toBe(403);
    state.subject.emailVerified = true;
    expect(
      (
        await POST(
          request("POST", {
            name: "Alex",
            question: "Build",
            email: "someone@example.com",
          }),
          params,
        )
      ).status,
    ).toBe(400);
    expect(
      (await GET(request("GET", undefined, "?mine=1"), params)).status,
    ).toBe(200);
    expect(
      (await (await GET(request("GET", undefined, "?mine=1"), params)).json())
        .data,
    ).toBeNull();
  });

  it("lets visitors update and withdraw their own request without membership", async () => {
    for (const question of ["Original question", "Reviewed question"]) {
      expect(
        (await POST(request("POST", { name: "Alex", question }), params))
          .status,
      ).toBe(200);
    }
    const own = await (
      await GET(request("GET", undefined, "?mine=1"), params)
    ).json();
    expect(own.data).toMatchObject({
      name: "Alex",
      question: "Reviewed question",
      email: "visitor@example.com",
    });
    state.subject.uid = "another-visitor";
    expect(
      (await (await GET(request("GET", undefined, "?mine=1"), params)).json())
        .data,
    ).toBeNull();
    await DELETE(request("DELETE"), params);
    state.subject.uid = "visitor";
    expect(
      (await (await GET(request("GET", undefined, "?mine=1"), params)).json())
        .data,
    ).not.toBeNull();
    expect((await DELETE(request("DELETE"), params)).status).toBe(200);
    expect(
      (await (await GET(request("GET", undefined, "?mine=1"), params)).json())
        .data,
    ).toBeNull();
  });

  it("restricts the request list to the convener and rejects private-group requests", async () => {
    await POST(request("POST", { name: "Alex", question: "Continue" }), params);
    expect((await GET(request(), params)).status).toBe(404);
    state.subject.uid = "host";
    const response = await GET(request(), params);
    expect(response.status).toBe(200);
    expect((await response.json()).data).toHaveLength(1);
    const ref = state.db.collection("cohortsV2").doc("request-test");
    const data = (await ref.get()).data();
    await ref.set({ ...data, visibility: "private" });
    state.subject.uid = "visitor";
    expect(
      (
        await POST(
          request("POST", { name: "Alex", question: "Private" }),
          params,
        )
      ).status,
    ).toBe(404);
  });
});
