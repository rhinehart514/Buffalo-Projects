import { projectSchema } from "@buffalo/schema";
import { describe, expect, it, vi } from "vitest";

import { createOpportunityHandlers } from "@/opportunityActions/handlers";
import { createOpportunityRequest } from "@/opportunityActions/http";
import type {
  ActionJourney,
  StarterArtifact,
} from "@/opportunityActions/contracts";

const journey: ActionJourney = {
  id: "journey",
  ownerId: "owner",
  opportunityId: "opportunity",
  opportunityRevision: 1,
  projectId: "project",
  createdAt: "2026-11-04T00:00:00Z",
  updatedAt: "2026-11-04T00:00:00Z",
  starter: {
    filename: "draft.html",
    sha256: "sha",
    generatedAt: "2026-11-04T00:00:00Z",
  },
  events: [],
};
const project = projectSchema.parse({
  id: "project",
  builderId: "owner",
  title: "My private Project",
  privacy: "private",
  createdAt: new Date("2026-11-04"),
  lastActiveAt: new Date("2026-11-04"),
});
const artifact: StarterArtifact = {
  filename: "draft.html",
  mimeType: "text/html",
  content: "<p>Draft</p>",
  sha256: "sha",
  generatedAt: "2026-11-04T00:00:00Z",
  sourceIds: [],
};
function request(body?: Record<string, string | boolean>, token?: string) {
  const init: RequestInit = {
    method: body ? "POST" : "GET",
    headers: new Headers({ "Content-Type": "application/json" }),
  };
  if (body) {
    init.body = JSON.stringify(body);
  }
  if (token) {
    new Headers(init.headers).set("Authorization", token);
    init.headers = {
      ...Object.fromEntries(new Headers(init.headers)),
      Authorization: token,
    };
  }
  return new Request(
    "https://buffaloprojects.com/api/opportunity-actions",
    init,
  );
}
const context = { params: Promise.resolve({ id: "journey" }) };
function setup() {
  const identities = new Map<string, string>();
  const denial = new Set<string>();
  const limit = async () => ({
    allowed: !denial.has("rate"),
    response: new Response("limited", { status: 429 }),
  });
  const session = vi.fn(async () => {
    const uid = identities.get("session");
    return uid ? { uid } : null;
  });
  const key = vi.fn(async () => {
    const uid = identities.get("key");
    return uid ? { uid } : null;
  });
  const authorize = createOpportunityRequest({ limit, session, key });
  const list = vi.fn(async () => [journey]);
  const start = vi.fn(
    async (owner: string, input: { opportunityId: string; consent: true }) => {
      expect(owner).toBe("owner");
      expect(input.opportunityId).toBe("opportunity");
      return { journey, project, artifact };
    },
  );
  const progress = vi.fn(async () => journey);
  const starter = vi.fn(async () => artifact);
  const matches = vi.fn(async () => []);
  const brief = vi.fn(async () => {
    throw new Error("Brief must not run when unauthorized");
  });
  const scoreboard = vi.fn(async () => {
    throw new Error("Scoreboard must not run when unauthorized");
  });
  const handlers = createOpportunityHandlers({
    authorize,
    admin: async () => null,
    limit,
    list,
    start,
    progress,
    starter,
    matches,
    brief,
    scoreboard,
  });
  return {
    handlers,
    sessionAs: (uid: string) => identities.set("session", uid),
    keyAs: (uid: string) => identities.set("key", uid),
    denyRate: () => denial.add("rate"),
    session,
    key,
    list,
    start,
    progress,
    starter,
    matches,
    brief,
    scoreboard,
  };
}
describe("opportunity action HTTP authority", () => {
  it("rejects every private operation without sign-in before service access", async () => {
    const h = setup();
    for (const response of [
      await h.handlers.list(request()),
      await h.handlers.start(request({ opportunityId: "id", consent: true })),
      await h.handlers.matches(request()),
      await h.handlers.progress(
        request({
          kind: "progress",
          stepId: "one",
          note: "I have completed meaningful source research.",
        }),
        context,
      ),
      await h.handlers.starter(request(), context),
      await h.handlers.brief(request(), context),
    ]) {
      expect(response.status).toBe(401);
    }
    for (const fn of [
      h.list,
      h.start,
      h.progress,
      h.starter,
      h.matches,
      h.brief,
    ]) {
      expect(fn).not.toHaveBeenCalled();
    }
  });
  it("keeps scoreboard admin-only", async () => {
    const h = setup();
    expect((await h.handlers.scoreboard(request())).status).toBe(403);
    expect(h.scoreboard).not.toHaveBeenCalled();
  });
  it("uses the authenticated owner and refuses forged owner and verification properties", async () => {
    const h = setup();
    h.sessionAs("owner");
    expect(
      (
        await h.handlers.start(
          request({ opportunityId: "opportunity", consent: true }),
        )
      ).status,
    ).toBe(201);
    expect(h.start).toHaveBeenCalledWith("owner", {
      opportunityId: "opportunity",
      consent: true,
    });
    expect(
      (
        await h.handlers.start(
          request({
            opportunityId: "opportunity",
            consent: true,
            ownerId: "victim",
          }),
        )
      ).status,
    ).toBe(400);
    expect(
      (
        await h.handlers.progress(
          request({
            kind: "outcome",
            outcome: "Funding",
            note: "A claim long enough to satisfy the field.",
            verification: "operator-verified",
          }),
          context,
        )
      ).status,
    ).toBe(400);
  });
  it("enforces the existing request rate limit before owner operations", async () => {
    const h = setup();
    h.denyRate();
    expect((await h.handlers.list(request())).status).toBe(429);
    expect(h.list).not.toHaveBeenCalled();
    expect(h.session).not.toHaveBeenCalled();
  });
  it("accepts an active owner API key and tags all recorded work as agent-authored", async () => {
    const h = setup();
    h.keyAs("key-owner");
    const input = {
      kind: "progress",
      stepId: "research",
      note: "The owner agent inspected the source and prepared a draft.",
    };
    expect(
      (await h.handlers.progress(request(input, "Bearer bp_testkey"), context))
        .status,
    ).toBe(200);
    expect(h.progress).toHaveBeenCalledWith(
      "key-owner",
      "journey",
      input,
      "agent",
    );
    expect(h.session).not.toHaveBeenCalled();
    const result = await h.handlers.list(
      request(undefined, "Bearer bp_testkey"),
    );
    expect(result.status).toBe(200);
    expect(h.list).toHaveBeenCalledWith("key-owner");
  });
  it("rejects invalid/revoked keys and never promotes API key identity to admin", async () => {
    const h = setup();
    expect(
      (await h.handlers.list(request(undefined, "Bearer bp_revoked"))).status,
    ).toBe(401);
    expect(h.list).not.toHaveBeenCalled();
    h.keyAs("key-owner");
    expect(
      (await h.handlers.scoreboard(request(undefined, "Bearer bp_testkey")))
        .status,
    ).toBe(403);
  });
  it("rejects non-HTTP evidence at the request boundary before service mutation", async () => {
    const h = setup();
    h.sessionAs("owner");
    expect(
      (
        await h.handlers.progress(
          request({
            kind: "outcome",
            outcome: "Funding",
            note: "This is an outcome claim with invalid evidence.",
            evidenceUrl: "mailto:person@example.com",
          }),
          context,
        )
      ).status,
    ).toBe(400);
    expect(h.progress).not.toHaveBeenCalled();
  });
});
