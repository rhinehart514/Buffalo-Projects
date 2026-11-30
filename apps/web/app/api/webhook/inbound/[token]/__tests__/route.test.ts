// oxlint-disable anti-slop/no-module-mocking -- inbound tests isolate token and work-entry boundaries.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { resolveToken, normalizeItem, createDraft } = vi.hoisted(() => ({
  resolveToken: vi.fn(),
  normalizeItem: vi.fn(),
  createDraft: vi.fn(),
}));

vi.mock("@/builders/webhookTokens", () => ({
  builderIdForWebhookToken: resolveToken,
}));
vi.mock("@/projects/inboundWebhook", () => ({
  normalizeInboundItem: normalizeItem,
  createDraftFromInbound: createDraft,
}));
vi.mock("@/utils/logger", () => ({
  logger: { error: vi.fn(), warn: vi.fn() },
}));

import { POST as postWithHeader } from "../../route";
import { POST } from "../route";

const params = { params: Promise.resolve({ token: "wh_test-token" }) };

type InboundTestBody = {
  title?: string;
  url?: string;
  occurredAt?: string;
  sourceRef?: string;
};

function request(
  body: string,
  extraHeaders: Record<string, string> = {},
): Request {
  return new Request(
    "https://buffaloprojects.com/api/webhook/inbound/wh_test-token",
    {
      method: "POST",
      headers: { "content-type": "application/json", ...extraHeaders },
      body,
    },
  );
}

function jsonRequest(body: InboundTestBody): Request {
  return request(JSON.stringify(body));
}

describe("POST /api/webhook/inbound/[token]", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubEnv("UPSTASH_REDIS_REST_URL", "");
    vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "");
    resolveToken.mockResolvedValue("builder-1");
    normalizeItem.mockReturnValue({
      title: "Shipped feature",
      sourceRef: "external-1",
      occurredAt: new Date("2026-08-25T12:00:00.000Z"),
      url: "https://example.com/proof",
    });
    createDraft.mockResolvedValue({ id: "entry-1", created: true });
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("rejects unknown webhook tokens before reading or writing the body", async () => {
    resolveToken.mockResolvedValueOnce(null);
    const response = await POST(
      jsonRequest({ title: "Sensitive work" }),
      params,
    );
    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: "Unauthorized" });
    expect(normalizeItem).not.toHaveBeenCalled();
    expect(createDraft).not.toHaveBeenCalled();
  });

  it("rejects malformed JSON, invalid bodies, and unusable titles", async () => {
    expect((await POST(request("not-json"), params)).status).toBe(400);
    expect((await POST(request("null"), params)).status).toBe(400);

    normalizeItem.mockReturnValueOnce(null);
    const invalid = await POST(jsonRequest({ title: "" }), params);
    expect(invalid.status).toBe(400);
    expect(await invalid.json()).toEqual({ error: "A `title` is required." });
    expect(createDraft).not.toHaveBeenCalled();
  });

  it("creates a draft idempotently and distinguishes created from duplicate deliveries", async () => {
    const created = await POST(
      jsonRequest({ title: "Shipped feature", sourceRef: "external-1" }),
      params,
    );
    expect(created.status).toBe(201);
    expect(created.headers.get("cache-control")).toBe("no-store");
    expect(await created.json()).toEqual({
      ok: true,
      id: "entry-1",
      created: true,
    });
    expect(createDraft).toHaveBeenCalledWith(
      "builder-1",
      expect.objectContaining({ sourceRef: "external-1" }),
    );

    createDraft.mockResolvedValueOnce({ id: "entry-1", created: false });
    const duplicate = await POST(
      jsonRequest({ title: "Shipped feature", sourceRef: "external-1" }),
      params,
    );
    expect(duplicate.status).toBe(200);
    expect(await duplicate.json()).toEqual({
      ok: true,
      id: "entry-1",
      created: false,
    });
  });

  it("returns a safe error when draft persistence fails", async () => {
    createDraft.mockRejectedValueOnce(new Error("database internals"));
    const response = await POST(
      jsonRequest({ title: "Shipped feature" }),
      params,
    );
    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ error: "Could not record item" });
  });

  it("rejects a body over the declared size before normalization", async () => {
    const response = await POST(
      request(JSON.stringify({ title: "small" }), {
        "content-length": "20000",
        "x-forwarded-for": "198.51.100.30",
      }),
      params,
    );

    expect(response.status).toBe(413);
    expect(await response.json()).toEqual({
      error: "Webhook body is too large",
      code: "PAYLOAD_TOO_LARGE",
    });
    expect(normalizeItem).not.toHaveBeenCalled();
    expect(createDraft).not.toHaveBeenCalled();
  });

  it("rejects an oversized streamed body even without a content-length header", async () => {
    const oversized = JSON.stringify({ title: "x".repeat(20_000) });
    const response = await POST(
      request(oversized, { "x-forwarded-for": "198.51.100.31" }),
      params,
    );

    expect(response.status).toBe(413);
    expect(await response.json()).toMatchObject({
      code: "PAYLOAD_TOO_LARGE",
    });
    expect(normalizeItem).not.toHaveBeenCalled();
    expect(createDraft).not.toHaveBeenCalled();
  });

  it("bounds inbound deliveries per source before persistence", async () => {
    vi.stubEnv("K_SERVICE", "web");
    const responses: Response[] = [];
    for (let index = 0; index <= 60; index += 1) {
      responses.push(
        await POST(
          request(JSON.stringify({ title: `Delivery ${index}` }), {
            "x-fah-client-ip": "198.51.100.32",
          }),
          {
            params: Promise.resolve({ token: "wh_test-token" }),
          },
        ),
      );
    }

    expect(
      responses.slice(0, 60).every((response) => response.status === 201),
    ).toBe(true);
    expect(responses.at(-1)?.status).toBe(429);
    expect(createDraft).toHaveBeenCalledTimes(60);
  });
});

describe("POST /api/webhook/inbound (Authorization header)", () => {
  function headerRequest(headers: Record<string, string> = {}): Request {
    return new Request("https://buffaloprojects.com/api/webhook/inbound", {
      method: "POST",
      headers: { "content-type": "application/json", ...headers },
      body: JSON.stringify({ title: "Shipped feature" }),
    });
  }

  beforeEach(() => {
    vi.clearAllMocks();
    resolveToken.mockResolvedValue("builder-1");
    normalizeItem.mockReturnValue({
      title: "Shipped feature",
      sourceRef: "external-1",
      occurredAt: new Date("2026-08-25T12:00:00.000Z"),
    });
    createDraft.mockResolvedValue({ id: "entry-1", created: true });
  });

  it("accepts the token as a bearer credential", async () => {
    const response = await postWithHeader(
      headerRequest({ Authorization: "Bearer wh_header-token" }),
    );

    expect(response.status).toBe(201);
    expect(resolveToken).toHaveBeenCalledWith("wh_header-token");
    expect(createDraft).toHaveBeenCalledWith(
      "builder-1",
      expect.objectContaining({ title: "Shipped feature" }),
    );
  });

  it("refuses a missing or non-bearer credential without a lookup", async () => {
    expect((await postWithHeader(headerRequest())).status).toBe(401);
    expect(
      (
        await postWithHeader(
          headerRequest({ Authorization: "Basic d2g6dG9rZW4=" }),
        )
      ).status,
    ).toBe(401);
    expect(resolveToken).not.toHaveBeenCalled();
  });

  it("refuses an unknown bearer token", async () => {
    resolveToken.mockResolvedValueOnce(null);
    const response = await postWithHeader(
      headerRequest({ Authorization: "Bearer wh_wrong" }),
    );
    expect(response.status).toBe(401);
    expect(createDraft).not.toHaveBeenCalled();
  });
});
