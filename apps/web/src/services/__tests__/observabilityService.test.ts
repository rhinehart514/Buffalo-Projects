// oxlint-disable anti-slop/no-module-mocking -- isolate fire-and-forget PostHog transport behavior.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { mockWarn } = vi.hoisted(() => ({
  mockWarn: vi.fn(),
}));

vi.mock("@/utils/logger", () => ({
  logger: {
    warn: mockWarn,
  },
}));

import { capture } from "../observabilityService";

interface CapturedBody {
  api_key: string;
  event: string;
  distinct_id: string;
  properties: {
    provider?: string;
    signatureValid?: boolean;
    source?: string;
    $lib: string;
  };
  timestamp: string;
}

describe("observabilityService", () => {
  const fetchMock = vi.fn<typeof fetch>();

  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal("fetch", fetchMock);
    fetchMock.mockResolvedValue(new Response(null, { status: 200 }));
    vi.stubEnv("POSTHOG_SERVER_KEY", "phc_test-key");
    vi.stubEnv("POSTHOG_HOST", "https://posthog.example");
    vi.stubEnv("NEXT_PUBLIC_POSTHOG_HOST", "https://public-posthog.example");
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("does nothing when the server key is absent", async () => {
    vi.stubEnv("POSTHOG_SERVER_KEY", "");

    await expect(
      capture({ event: "evidence.source.connected" }),
    ).resolves.toBeUndefined();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("captures privacy-safe properties with an explicit identity", async () => {
    await capture({
      event: "evidence.webhook.received",
      distinctId: "builder-1",
      properties: { provider: "github", signatureValid: true },
    });

    expect(fetchMock).toHaveBeenCalledWith(
      "https://posthog.example/capture/",
      expect.objectContaining({
        method: "POST",
        headers: { "Content-Type": "application/json" },
        keepalive: true,
      }),
    );
    const request = fetchMock.mock.calls[0]?.[1];
    // SAFETY: capture serializes a fixed event envelope with these fields.
    const body = JSON.parse(String(request?.body)) as CapturedBody;
    expect(body).toMatchObject({
      api_key: "phc_test-key",
      event: "evidence.webhook.received",
      distinct_id: "builder-1",
      properties: {
        provider: "github",
        signatureValid: true,
        $lib: "buffalo-projects-server",
      },
    });
    expect(body.timestamp).toEqual(expect.any(String));
  });

  it("uses the public host when the private host is unset and defaults identity to server", async () => {
    vi.stubEnv("POSTHOG_HOST", "");

    await capture({
      event: "evidence.sync.failed",
      properties: { source: "linear" },
    });

    expect(fetchMock).toHaveBeenCalledWith(
      "https://public-posthog.example/capture/",
      expect.any(Object),
    );
    // SAFETY: capture serializes a fixed event envelope with these fields.
    const body = JSON.parse(
      String(fetchMock.mock.calls[0]?.[1]?.body),
    ) as CapturedBody;
    expect(body.distinct_id).toBe("server");
  });

  it("falls back to the hosted PostHog URL and swallows provider failures", async () => {
    vi.stubEnv("POSTHOG_HOST", "");
    vi.stubEnv("NEXT_PUBLIC_POSTHOG_HOST", "");
    fetchMock.mockRejectedValueOnce(new Error("posthog offline"));

    await expect(
      capture({ event: "evidence.sync.failed" }),
    ).resolves.toBeUndefined();
    expect(fetchMock).toHaveBeenCalledWith(
      "https://app.posthog.com/capture/",
      expect.any(Object),
    );
    expect(mockWarn).toHaveBeenCalledWith(
      "posthog capture failed",
      expect.objectContaining({ message: "posthog offline" }),
    );
  });
});
