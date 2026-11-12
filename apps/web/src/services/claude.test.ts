import { describe, expect, it } from "vitest";
import { z } from "zod/v4";

import {
  claudeReader,
  type ParsingClient,
  type ReadRequestBody,
} from "./claude";

const Answer = z.object({ kind: z.enum(["jobs", "events"]) });

/** A stand-in for the SDK's `messages.parse`, recording each request. */
function client(response: {
  stop_reason: string | null;
  parsed_output: { kind: string } | null;
}) {
  const requests: ReadRequestBody[] = [];
  const fake: ParsingClient = {
    messages: {
      parse: async (request) => {
        requests.push(request);
        return response;
      },
    },
  };
  return { requests, fake };
}

describe("Claude reader", () => {
  it("returns the parsed reading and asks with the model, low effort and a schema format", async () => {
    const { requests, fake } = client({
      stop_reason: "end_turn",
      parsed_output: { kind: "jobs" },
    });
    const read = claudeReader({
      apiKey: "unused",
      model: "claude-haiku-5-5",
      client: fake,
    });
    await expect(
      read({ system: "rules", message: "remote jobs", schema: Answer }),
    ).resolves.toEqual({ kind: "jobs" });
    expect(requests[0]).toMatchObject({
      model: "claude-haiku-5-5",
      system: "rules",
      messages: [{ role: "user", content: "remote jobs" }],
      output_config: { effort: "low" },
    });
  });

  it("treats a refusal, a cut-off or an off-schema answer as a failure so local parsing answers instead", async () => {
    const reader = (response: {
      stop_reason: string | null;
      parsed_output: { kind: string } | null;
    }) =>
      claudeReader({
        apiKey: "unused",
        model: "m",
        client: client(response).fake,
      });
    await expect(
      reader({ stop_reason: "refusal", parsed_output: null })({
        system: "",
        message: "x",
        schema: Answer,
      }),
    ).rejects.toThrow(/declined/);
    await expect(
      reader({ stop_reason: "max_tokens", parsed_output: { kind: "jobs" } })({
        system: "",
        message: "x",
        schema: Answer,
      }),
    ).rejects.toThrow(/incomplete/);
    await expect(
      reader({ stop_reason: "end_turn", parsed_output: null })({
        system: "",
        message: "x",
        schema: Answer,
      }),
    ).rejects.toThrow(/incomplete/);
    await expect(
      reader({ stop_reason: "end_turn", parsed_output: { kind: "weather" } })({
        system: "",
        message: "x",
        schema: Answer,
      }),
    ).rejects.toThrow();
  });
});
