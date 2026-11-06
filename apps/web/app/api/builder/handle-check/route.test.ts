import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GET } from "./route";
import {
  installAdminNetworkFixture,
  restoreAdminNetworkFixture,
} from "@/test/adminNetworkFixture";
let fixture: ReturnType<typeof installAdminNetworkFixture>;
beforeEach(() => {
  vi.stubEnv("UPSTASH_REDIS_REST_URL", "");
  vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "");
  fixture = installAdminNetworkFixture("owner", "owner@example.org");
});
afterEach(() => {
  restoreAdminNetworkFixture();
  vi.unstubAllEnvs();
});

describe("public handle availability", () => {
  it("requires a valid handle without exposing reservation records", async () => {
    const missing = await GET(
      new Request("https://bp.test/api/builder/handle-check"),
    );
    expect(missing.status).toBe(400);
    expect(await missing.json()).toEqual({
      available: false,
      error: "Handle is required",
    });
    const invalid = await GET(
      new Request("https://bp.test/api/builder/handle-check?handle=a"),
    );
    expect(invalid.status).toBe(200);
    expect(await invalid.json()).toMatchObject({
      available: false,
      error: expect.any(String),
    });
  });
  it("reflects both indexed and legacy reservations without returning owner identities", async () => {
    const request = () =>
      new Request("https://bp.test/api/builder/handle-check?handle=maker");
    expect(await (await GET(request())).json()).toEqual({ available: true });
    fixture.seed("handleIndex/maker", { uid: "private-owner" });
    expect(await (await GET(request())).json()).toEqual({ available: false });
    fixture.values.delete("handleIndex/maker");
    fixture.seed("builders/legacy", { handle: "maker" });
    expect(await (await GET(request())).json()).toEqual({ available: false });
    expect(fixture.updated).toHaveLength(0);
  });
});
