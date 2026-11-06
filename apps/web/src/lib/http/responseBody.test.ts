import { describe, expect, it } from "vitest";

import {
  readRemoteResponseText,
  readRemoteJson,
  readResponseText,
} from "./responseBody";
import { z } from "zod";

const collectorError = (
  message: string,
  code: "fetch" | "response_too_large",
) => Object.assign(new Error(message), { code });

function noStreamResponse(length?: string) {
  const response = new Response(null, {
    headers: length ? { "content-length": length } : {},
  });
  response.text = async () => "hello";
  return response;
}

function cancellingResponse() {
  return new Response(
    new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(new TextEncoder().encode("hello"));
      },
      cancel() {
        throw new Error("Cancellation failed");
      },
    }),
  );
}

describe("bounded response policies", () => {
  it("retains the provider fallback and collector requirement for trustworthy advertised length", async () => {
    await expect(readRemoteResponseText(noStreamResponse(), 8)).resolves.toBe(
      "hello",
    );
    await expect(
      readResponseText(noStreamResponse(), 8, collectorError),
    ).rejects.toMatchObject({
      code: "response_too_large",
      message: "Response has no stream and no trustworthy content-length",
    });
    await expect(
      readResponseText(noStreamResponse("5"), 8, collectorError),
    ).resolves.toBe("hello");
  });

  it("keeps provider cancellation failure nullable and collector cancellation failure observable", async () => {
    await expect(
      readRemoteResponseText(cancellingResponse(), 2),
    ).resolves.toBeNull();
    await expect(
      readResponseText(cancellingResponse(), 2, collectorError),
    ).rejects.toThrow("Cancellation failed");
  });

  it("decodes split source bytes and keeps the exact collector overflow error", async () => {
    const bytes = new TextEncoder().encode("Buffalo 🦬");
    const response = () =>
      new Response(
        new ReadableStream<Uint8Array>({
          start(controller) {
            controller.enqueue(bytes.slice(0, 9));
            controller.enqueue(bytes.slice(9));
            controller.close();
          },
        }),
      );
    await expect(
      readResponseText(response(), bytes.length, collectorError),
    ).resolves.toBe("Buffalo 🦬");
    await expect(
      readRemoteResponseText(response(), bytes.length),
    ).resolves.toBe("Buffalo 🦬");
    await expect(
      readResponseText(response(), 2, collectorError),
    ).rejects.toMatchObject({
      code: "response_too_large",
      message: "Response exceeds 2 bytes",
    });
  });

  it("retains provider JSON body, syntax and schema failure distinctions", async () => {
    const schema = z.object({ value: z.string() });
    await expect(
      readRemoteJson(new Response('{"value":"source"}'), schema, 100),
    ).resolves.toEqual({ ok: true, value: { value: "source" } });
    await expect(
      readRemoteJson(new Response("invalid"), schema, 100),
    ).resolves.toEqual({ ok: false, reason: "json" });
    await expect(
      readRemoteJson(new Response("{}"), schema, 100),
    ).resolves.toEqual({ ok: false, reason: "schema" });
    await expect(
      readRemoteJson(new Response("too large"), schema, 2),
    ).resolves.toEqual({ ok: false, reason: "body" });
  });
});
