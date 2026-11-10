import { describe, expect, it } from "vitest";
import { z } from "zod/v4";

import { claudeReader, type ParsingClient } from "./claude";

const Answer = z.object({ kind: z.enum(["jobs", "events"]) });

/** A stand-in for the SDK's `messages.parse`, recording each request. */
function client(response: { stop_reason: string; parsed_output: unknown }) {
  const requests: unknown[] = [];
  const parse = async (request: unknown) => {
    requests.push(request);
    return response;
  };
  // SAFETY: the reader only calls `messages.parse` and reads stop_reason and parsed_output.
  return { requests, fake: { messages: { parse } } as unknown as ParsingClient };
}

describe("Claude reader", () => {
  it("returns the parsed reading and asks with the model, low effort and a schema format", async () => {
    const { requests, fake } = client({ stop_reason: "end_turn", parsed_output: { kind: "jobs" } });
    const read = claudeReader({ apiKey: "unused", model: "claude-haiku-5-5", client: fake });
    await expect(read({ system: "rules", message: "remote jobs", schema: Answer })).resolves.toEqual({ kind: "jobs" });
    expect(requests[0]).toMatchObject({
      model: "claude-haiku-5-5",
      system: "rules",
      messages: [{ role: "user", content: "remote jobs" }],
      output_config: { effort: "low" },
    });
  });

  it("treats a refusal or a cut-off answer as a failure so local parsing answers instead", async () => {
    const refused = claudeReader({ apiKey: "unused", model: "m", client: client({ stop_reason: "refusal", parsed_output: null }).fake });
    await expect(refused({ system: "", message: "x", schema: Answer })).rejects.toThrow(/declined/);
    const cut = claudeReader({ apiKey: "unused", model: "m", client: client({ stop_reason: "max_tokens", parsed_output: { kind: "jobs" } }).fake });
    await expect(cut({ system: "", message: "x", schema: Answer })).rejects.toThrow(/incomplete/);
    const empty = claudeReader({ apiKey: "unused", model: "m", client: client({ stop_reason: "end_turn", parsed_output: null }).fake });
    await expect(empty({ system: "", message: "x", schema: Answer })).rejects.toThrow(/incomplete/);
  });
});
