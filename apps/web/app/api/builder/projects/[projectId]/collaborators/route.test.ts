import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DELETE } from "./route";
import {
  installAdminNetworkFixture,
  restoreAdminNetworkFixture,
} from "@/test/adminNetworkFixture";

let fixture: ReturnType<typeof installAdminNetworkFixture>;
const context = { params: Promise.resolve({ projectId: "app" }) };
const path = "builders/owner/projects/app";
function request(query = "", authorized = true) {
  return new Request(
    `https://bp.test/api/builder/projects/app/collaborators${query}`,
    {
      method: "DELETE",
      headers: authorized ? { Authorization: "Bearer token" } : {},
    },
  );
}
beforeEach(() => {
  fixture = installAdminNetworkFixture("owner", "owner@example.org");
  vi.stubEnv("UPSTASH_REDIS_REST_URL", "");
  vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "");
  fixture.seed(path, {
    title: "App",
    privacy: "private",
    createdAt: new Date(),
    updatedAt: new Date(),
    lastActiveAt: new Date(),
    collaborators: [],
    collaboratorIds: [],
  });
});
afterEach(() => {
  restoreAdminNetworkFixture();
  vi.unstubAllEnvs();
});

describe("collaborator removal boundaries", () => {
  it("requires authentication and an explicit target", async () => {
    expect((await DELETE(request("?uid=other", false), context)).status).toBe(
      401,
    );
    const response = await DELETE(request(), context);
    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({
      error: "uid query parameter is required",
    });
    expect(fixture.updated).toHaveLength(0);
  });
  it("returns a domain error for a nonmember without mutating the project", async () => {
    const response = await DELETE(request("?uid=other"), context);
    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({
      error: "Not a collaborator on this project",
    });
    expect(fixture.updated).toHaveLength(0);
  });
  it("does not resolve another owner's private project for a stranger", async () => {
    fixture.values.delete(path);
    fixture.seed("builders/stranger/projects/app", {
      title: "Private",
      privacy: "private",
      createdAt: new Date(),
      updatedAt: new Date(),
    });
    const response = await DELETE(request("?uid=owner"), context);
    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: "Project not found" });
    expect(fixture.updated).toHaveLength(0);
  });
});
