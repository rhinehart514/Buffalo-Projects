import { afterEach, describe, expect, it, vi } from "vitest";

import { GET, POST } from "./route";

import { createUnsubscribeToken } from "@/alerts/unsubscribeToken";

const request = () =>
  new Request("https://buffaloprojects.com/api/alerts/unsubscribe");
const context = (token: string) => ({ params: Promise.resolve({ token }) });

afterEach(() => vi.unstubAllEnvs());

describe("/api/alerts/unsubscribe/[token] route", () => {
  it("asks for confirmation on GET without changing preferences", async () => {
    vi.stubEnv("UNSUBSCRIBE_SECRET", "route-test-secret");
    const token = createUnsubscribeToken("owner");
    const response = await GET(request(), context(token));

    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(await response.text()).toContain(
      `action="/api/alerts/unsubscribe/${token}"`,
    );
  });

  it("rejects forged GET and POST links before reaching storage", async () => {
    vi.stubEnv("UNSUBSCRIBE_SECRET", "route-test-secret");
    const read = await GET(request(), context("owner.forged"));
    expect(read.status).toBe(400);
    const write = await POST(request(), context("owner.forged"));
    expect(write.status).toBe(400);
  });
});
