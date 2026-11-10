import { afterEach, describe, expect, it } from "vitest";

import {
  installAdminNetworkFixture,
  restoreAdminNetworkFixture,
} from "@/test/adminNetworkFixture";

import { GET, POST } from "./route";

const endpoint = "https://buffaloprojects.com/api/builder/sources/webhook";
const authorized = { Authorization: "Bearer valid-token" };

afterEach(restoreAdminNetworkFixture);

describe("Builder webhook token management", () => {
  it("does not disclose or mint a token without an active Builder", async () => {
    const get = await GET(new Request(endpoint));
    const post = await POST(new Request(endpoint, { method: "POST" }));

    expect(get.status).toBe(401);
    expect(post.status).toBe(401);
  });

  it("shows token existence without revealing the token, then rotates it", async () => {
    const fixture = installAdminNetworkFixture(
      "builder-1",
      "builder@example.com",
    );
    const get = await GET(new Request(endpoint, { headers: authorized }));
    expect(get.status).toBe(200);
    await expect(get.json()).resolves.toMatchObject({ hasToken: false });

    const post = await POST(
      new Request(endpoint, { method: "POST", headers: authorized }),
    );
    expect(post.status).toBe(200);
    const body = await post.json();
    expect(body.url).toMatch(/\/api\/webhook\/inbound\/wh_[a-f0-9]{32}$/u);
    expect(
      fixture.values.get("builders/builder-1")?.["webhookTokenHash"],
    ).toMatch(/^[a-f0-9]{64}$/u);

    const again = await GET(new Request(endpoint, { headers: authorized }));
    await expect(again.json()).resolves.toMatchObject({ hasToken: true });
  });
});
