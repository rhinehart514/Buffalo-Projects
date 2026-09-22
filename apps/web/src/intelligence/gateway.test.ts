import { afterEach, describe, expect, it, vi } from "vitest";

import { discover } from "./discover";
import { answerWithGateway } from "./gateway";
import { fixtureInput, fixtureReader, fixtureTime } from "./tests/fixtures";

afterEach(() => {
  vi.unstubAllEnvs();
});

async function fixtureDiscovery() {
  return discover(fixtureInput, {
    reader: fixtureReader(),
    now: () => fixtureTime,
  });
}

describe("AI Gateway chat synthesis", () => {
  it("stays local when the model feature is disabled", async () => {
    const fetcher = vi.fn<typeof fetch>();
    const discovery = await fixtureDiscovery();
    const result = await answerWithGateway(
      fixtureInput.request,
      discovery,
      fetcher,
    );
    expect(result.mode).toBe("local");
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("grounds a model answer in retrieved records and drops unknown citations", async () => {
    vi.stubEnv("BUFFALO_CHAT_MODEL_ENABLED", "1");
    vi.stubEnv("AI_GATEWAY_API_KEY", "synthetic-gateway-key");
    const discovery = await fixtureDiscovery();
    const cited = discovery.matches[0]!.record.id;
    const fetcher = vi.fn<typeof fetch>(async () =>
      Response.json({
        choices: [
          {
            message: {
              content: JSON.stringify({
                answer: "Start with the current CAD enclosure request.",
                citations: [cited, "invented-record"],
              }),
            },
          },
        ],
      }),
    );
    const result = await answerWithGateway(
      fixtureInput.request,
      discovery,
      fetcher,
    );
    expect(result).toMatchObject({
      mode: "model",
      citations: [cited],
      answer: "Start with the current CAD enclosure request.",
    });
    const request = fetcher.mock.calls[0]?.[1];
    expect(request?.redirect).toBe("error");
    expect(JSON.stringify(result)).not.toContain("synthetic-gateway-key");
  });

  it("falls back to local wording when the gateway fails", async () => {
    vi.stubEnv("BUFFALO_CHAT_MODEL_ENABLED", "1");
    vi.stubEnv("AI_GATEWAY_API_KEY", "synthetic-gateway-key");
    const discovery = await fixtureDiscovery();
    const result = await answerWithGateway(
      fixtureInput.request,
      discovery,
      vi.fn<typeof fetch>(async () => new Response(null, { status: 503 })),
    );
    expect(result.mode).toBe("local");
    expect(result.discovery.matches).toHaveLength(discovery.matches.length);
  });
});
