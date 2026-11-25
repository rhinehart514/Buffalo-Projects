// @vitest-environment node
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

import * as store from "@/exchanges/projectStore";
import * as lib from "@/lib/http/apiKeyAuth";
import * as invites from "@/projects/invites";
import {
  jsonRequest,
  routeBuilder,
  stubBuildRouteAccess,
} from "@/test/buildRouteAccess";

const access = stubBuildRouteAccess();
const listProject = vi
  .spyOn(store, "listProjectResponses")
  .mockResolvedValue([]);
const listInvites = vi.spyOn(invites, "listInvites").mockResolvedValue([
  {
    id: "invite-1",
    kind: "co_owner",
    role: undefined,
    inviteeEmail: "dan@example.org",
    inviterId: "builder-1",
    createdAt: "2026-11-24T15:00:00.000Z",
    expiresAt: "2026-12-08T15:00:00.000Z",
  },
]);
const sent = vi.spyOn(store, "listSentResponses").mockResolvedValue([]);
const incoming = vi.spyOn(store, "listIncomingResponses").mockResolvedValue([]);
const mine = vi.spyOn(store, "sentResponseToAsk").mockResolvedValue(null);
const execute = vi.spyOn(store, "executeResponse");
const { GET, POST } = await import("./route");
const url = "https://buffaloprojects.com/api/building/responses";
const close = JSON.stringify({ action: "close", id: "response-1" });
const keyed = (path: string, init: RequestInit = {}) =>
  new Request(`${url}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      Authorization: "Bearer bp_key",
    },
  });

beforeEach(() => {
  vi.clearAllMocks();
  access.subject.mockResolvedValue(routeBuilder);
});
afterAll(() => vi.restoreAllMocks());

describe("/api/building/responses", () => {
  it("lists what the signed-in builder sent and received", async () => {
    access.subject.mockResolvedValueOnce(null);
    expect((await GET(new Request(url))).status).toBe(401);

    const response = await GET(new Request(url));
    await expect(response.json()).resolves.toEqual({ sent: [], received: [] });
    expect(sent).toHaveBeenCalledWith("builder-1");
    expect(incoming).toHaveBeenCalledWith("builder-1");
  });

  it("reads one ask's response for its sender", async () => {
    const response = await GET(new Request(`${url}?askId=ask-1`));
    await expect(response.json()).resolves.toEqual({ response: null });
    expect(mine).toHaveBeenCalledWith("builder-1", "ask-1");
    expect((await GET(new Request(`${url}?askId=bad%20id`))).status).toBe(400);
  });

  it("reads what came in on a Project with its pending invites, never an inviter", async () => {
    const response = await GET(new Request(`${url}?projectId=project-1`));
    expect(response.status).toBe(200);
    expect(listProject).toHaveBeenCalledWith("builder-1", {
      ownerId: "builder-1",
      projectId: "project-1",
    });
    const body: unknown = await response.json();
    expect(body).toEqual({
      responses: [],
      invites: [
        {
          id: "invite-1",
          kind: "co_owner",
          inviteeEmail: "dan@example.org",
          createdAt: "2026-11-24T15:00:00.000Z",
          expiresAt: "2026-12-08T15:00:00.000Z",
        },
      ],
    });
    expect(listInvites).toHaveBeenCalledWith("builder-1", "project-1");

    await GET(new Request(`${url}?projectId=project-1&ownerId=maya`));
    expect(listProject).toHaveBeenLastCalledWith("builder-1", {
      ownerId: "maya",
      projectId: "project-1",
    });
    expect((await GET(new Request(`${url}?projectId=bad%20id`))).status).toBe(
      400,
    );
  });

  it("lets the owner's own key read a Project's responses and nothing else", async () => {
    access.subject.mockResolvedValue(null);
    vi.spyOn(lib, "verifyApiKey").mockResolvedValue({
      uid: "builder-1",
    } as Awaited<ReturnType<typeof lib.verifyApiKey>>);

    expect((await GET(keyed("?projectId=project-1"))).status).toBe(200);
    expect((await GET(keyed(""))).status).toBe(403);
    expect((await GET(keyed("?askId=ask-1"))).status).toBe(403);
    const refused = await POST(keyed("", { method: "POST", body: close }));
    expect(refused.status).toBe(403);
    expect(execute).not.toHaveBeenCalled();
  });

  it("executes response commands and rejects malformed ones", async () => {
    execute.mockResolvedValueOnce({ id: "response-1" } as Awaited<
      ReturnType<typeof store.executeResponse>
    >);
    const closed = await POST(jsonRequest(url, close));
    expect(closed.status).toBe(200);
    await expect(closed.json()).resolves.toEqual({
      response: { id: "response-1" },
    });
    expect(execute).toHaveBeenCalledWith(
      "builder-1",
      expect.objectContaining({ action: "close", id: "response-1" }),
    );

    expect((await POST(jsonRequest(url, "not json"))).status).toBe(400);
  });
});
