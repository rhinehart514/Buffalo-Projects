// @vitest-environment node
import { describe, expect, it, vi } from "vitest";

import { createTeamOrganizationHandlers } from "./handler";

import { BuildForbidden, BuildInvalid } from "@/lib/operationErrors";
import { OrganizationTeamError } from "@/organizations/managementErrors";

const subject = {
  uid: "person:blake",
  email: "blake@moog.com",
  emailVerified: true,
  isAdmin: false,
};
const allow = () => Promise.resolve({ allowed: true as const, response: null });

function handlers(
  overrides: Partial<Parameters<typeof createTeamOrganizationHandlers>[0]> = {},
) {
  return createTeamOrganizationHandlers({
    authenticate: () => Promise.resolve(subject),
    // SAFETY: the handlers read only `allowed` and `response`.
    rateLimit: allow as never,
    organizationOf: () => Promise.resolve("organization:moog"),
    offerings: {
      list: vi.fn().mockResolvedValue([]),
      mutate: vi.fn(),
    },
    adjustments: {
      list: vi.fn().mockResolvedValue([]),
      save: vi.fn(),
    },
    ...overrides,
  });
}

const get = () => new Request("https://bp.test/api/teams/t/organization");
const put = (json: string) =>
  new Request("https://bp.test/api/teams/t/organization/adjustments", {
    method: "PUT",
    body: json,
  });

describe("an Organization's team working on its record", () => {
  it("asks a signed-out person to sign in", async () => {
    const response = await handlers({
      authenticate: () => Promise.resolve(null),
    }).read(get(), "t");
    expect(response.status).toBe(401);
  });

  it("says so when the team speaks for no organization", async () => {
    const response = await handlers({
      organizationOf: () => Promise.resolve(null),
    }).read(get(), "t");
    expect(response.status).toBe(404);
  });

  it("shows a teammate without a grant only what's published, and that they can't edit", async () => {
    const list = vi
      .fn()
      .mockRejectedValueOnce(
        new OrganizationTeamError("Organization unavailable.", 404),
      )
      .mockResolvedValueOnce([{ id: "published-role" }]);
    const response = await handlers({
      offerings: { list, mutate: vi.fn() },
    }).read(get(), "t");
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      offerings: [{ id: "published-role" }],
      canEdit: false,
      adjustments: [],
    });
    expect(list).toHaveBeenLastCalledWith("organization:moog");
  });

  it("passes a correction to the Organization's record with the caller's identity", async () => {
    const save = vi.fn().mockResolvedValue({ closed: true, revision: 1 });
    const command = {
      recordType: "jobs.opening",
      recordId: "moog-controls-engineer",
      expectedRevision: 0,
      fields: { closed: true, pay: null, location: null, note: null },
    };
    const response = await handlers({
      adjustments: { list: vi.fn(), save },
    }).adjust(put(JSON.stringify(command)), "t");
    expect(response.status).toBe(200);
    expect(save).toHaveBeenCalledWith("organization:moog", subject, command);
  });

  it("turns a malformed correction into a plain 400", async () => {
    const response = await handlers().adjust(put('{"recordId":""}'), "t");
    expect(response.status).toBe(400);
  });

  it("posts one of the Organization's own roles with the caller's identity", async () => {
    const mutate = vi.fn().mockResolvedValue({ id: "role", revision: 1 });
    const command = {
      action: "save",
      expectedRevision: 0,
      fields: {
        title: "Makerspace Assistant",
        kind: "job",
        description: "Help patrons with the printers.",
        audience: "",
        action: "Apply",
        url: "https://library.example/jobs/makerspace",
        deadline: null,
        maintainerId: null,
      },
    };
    const response = await handlers({
      offerings: { list: vi.fn(), mutate },
    }).offering(
      new Request("https://bp.test/api/teams/t/organization/offerings", {
        method: "POST",
        body: JSON.stringify(command),
      }),
      "t",
    );
    expect(response.status).toBe(200);
    expect(mutate).toHaveBeenCalledWith("organization:moog", subject, command);
  });

  it("holds back someone writing too fast", async () => {
    const response = await handlers({
      rateLimit: () =>
        // SAFETY: the handlers read only `allowed` and `response`.
        Promise.resolve({ allowed: false, response: null }) as never,
    }).adjust(put("{}"), "t");
    expect(response.status).toBe(429);
  });

  it("names who may do what when the team or the grant says no", async () => {
    const response = await handlers({
      organizationOf: () =>
        Promise.reject(new BuildForbidden("You're not on this team.")),
    }).read(get(), "t");
    expect(response.status).toBe(403);
    const missing = await handlers({
      organizationOf: () =>
        Promise.reject(new BuildInvalid("That team doesn't exist.")),
    }).read(get(), "t");
    expect(missing.status).toBe(404);
  });
});
