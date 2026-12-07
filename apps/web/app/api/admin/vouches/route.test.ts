import { afterEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";

import { adminAuth } from "@/services/firebaseAdmin";
import * as builderService from "@/builders/service";
import * as vouchService from "@/vouches/vouchService";

import { GET } from "./route";

function authenticateAsAdmin() {
  Object.defineProperty(adminAuth, "verifyIdToken", {
    configurable: true,
    value: vi.fn().mockResolvedValue({ uid: "admin-1", admin: true }),
  });
}

function request(
  url = "https://buffaloprojects.com/api/admin/vouches",
  authorized = true,
) {
  return new Request(url, {
    headers: authorized ? { Authorization: "Bearer token" } : {},
  });
}

afterEach(() => {
  vi.restoreAllMocks();
  Reflect.deleteProperty(adminAuth, "verifyIdToken");
});

describe("GET /api/admin/vouches", () => {
  it("distinguishes missing credentials from a non-admin token", async () => {
    const missing = await GET(request(undefined, false));
    expect(missing.status).toBe(401);
    await expect(missing.json()).resolves.toEqual({ error: "Unauthorized" });

    Object.defineProperty(adminAuth, "verifyIdToken", {
      configurable: true,
      value: vi.fn().mockResolvedValue({ uid: "builder-1", admin: false }),
    });
    const forbidden = await GET(request());
    expect(forbidden.status).toBe(403);
    await expect(forbidden.json()).resolves.toEqual({ error: "Unauthorized" });
  });

  it("passes the page cursor and returns the authorized page", async () => {
    authenticateAsAdmin();
    const list = vi
      .spyOn(vouchService, "listVouchesForModeration")
      .mockResolvedValue({
        vouches: [
          {
            id: "vouch-1",
            builderId: null,
            authorName: "Sam",
            authorRole: null,
            text: "Good work",
            relationship: null,
            contribution: null,
            outcome: null,
            visible: true,
            createdAt: "2026-09-01T00:00:00.000Z",
            completedAt: null,
          },
        ],
        nextCursor: "2026-09-01T00:00:00.000Z",
      });
    const response = await GET(
      request("https://buffaloprojects.com/api/admin/vouches?cursor=previous"),
    );
    expect(response.status).toBe(200);
    await expect(response.json()).resolves.toEqual({
      ok: true,
      data: {
        vouches: [
          {
            id: "vouch-1",
            builderId: null,
            authorName: "Sam",
            authorRole: null,
            text: "Good work",
            relationship: null,
            contribution: null,
            outcome: null,
            visible: true,
            createdAt: "2026-09-01T00:00:00.000Z",
            completedAt: null,
            builderHandle: null,
          },
        ],
        nextCursor: "2026-09-01T00:00:00.000Z",
        unreadableBuilders: 0,
      },
    });
    expect(list).toHaveBeenCalledWith({ cursor: "previous", limit: 50 });
  });

  it("still lists vouches whose Builder document is malformed, and counts them", async () => {
    authenticateAsAdmin();
    const vouch = {
      builderId: null,
      authorName: "Sam",
      authorRole: null,
      text: "Good work",
      relationship: null,
      contribution: null,
      outcome: null,
      visible: true,
      createdAt: "2026-09-01T00:00:00.000Z",
      completedAt: null,
    };
    vi.spyOn(vouchService, "listVouchesForModeration").mockResolvedValue({
      vouches: [
        { ...vouch, id: "vouch-good", builderId: "good" },
        { ...vouch, id: "vouch-bad", builderId: "malformed" },
      ],
      nextCursor: null,
    });
    vi.spyOn(builderService, "getBuilderIfReadable").mockImplementation(
      async (uid) =>
        uid === "good"
          ? {
              uid,
              name: "Good Builder",
              handle: "good-handle",
              email: "",
              track: "builder",
              role: "builder",
              mode: "solo",
              tags: [],
              privacy: "public",
              hasApiKey: false,
            }
          : "unreadable",
    );

    const response = await GET(request());
    expect(response.status).toBe(200);
    const payload = z
      .object({
        data: z.object({
          vouches: z.array(
            z.object({ id: z.string(), builderHandle: z.string().nullable() }),
          ),
          unreadableBuilders: z.number(),
        }),
      })
      .parse(await response.json());
    expect(payload.data.unreadableBuilders).toBe(1);
    expect(
      payload.data.vouches.map(({ id, builderHandle }) => [id, builderHandle]),
    ).toEqual([
      ["vouch-good", "good-handle"],
      ["vouch-bad", null],
    ]);
  });

  it("returns a controlled error if the read fails", async () => {
    authenticateAsAdmin();
    vi.spyOn(vouchService, "listVouchesForModeration").mockRejectedValue(
      new Error("database offline"),
    );
    const response = await GET(request());
    expect(response.status).toBe(500);
    await expect(response.json()).resolves.toEqual({
      error: "Failed to list vouches",
    });
  });
});
