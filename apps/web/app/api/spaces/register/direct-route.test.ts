import { afterAll, afterEach, describe, expect, it, vi } from "vitest";

vi.hoisted(() => {
  vi.stubEnv("UPSTASH_REDIS_REST_URL", "");
  vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "");
});

import {
  installAdminNetworkFixture,
  restoreAdminNetworkFixture,
} from "@/test/adminNetworkFixture";

import { POST } from "./route";

const endpoint = "https://buffaloprojects.com/api/spaces/register";
const body = {
  name: "Community Studio",
  address: "100 Main Street, Buffalo",
  description: "A shared room for community projects.",
};

function request(payload: string, authorized = true) {
  return new Request(endpoint, {
    method: "POST",
    headers: authorized ? { Authorization: "Bearer valid-token" } : {},
    body: payload,
  });
}

afterEach(restoreAdminNetworkFixture);
afterAll(() => vi.unstubAllEnvs());

describe("POST /api/spaces/register route", () => {
  it("requires a verified network identity before accepting a registration", async () => {
    const response = await POST(request(JSON.stringify(body), false));
    expect(response.status).toBe(401);
  });

  it("rejects malformed JSON and saves the caller as contact", async () => {
    const fixture = installAdminNetworkFixture(
      "person-1",
      "person@example.com",
    );
    const malformed = await POST(request("{"));
    expect(malformed.status).toBe(400);

    const saved = await POST(request(JSON.stringify(body)));
    expect(saved.status).toBe(201);
    const result = await saved.json();
    expect(fixture.values.get(`spaceRegistrations/${result.id}`)).toMatchObject(
      {
        ...body,
        subjectId: "person-1",
        contactEmail: "person@example.com",
        status: "received",
      },
    );
  });
});
