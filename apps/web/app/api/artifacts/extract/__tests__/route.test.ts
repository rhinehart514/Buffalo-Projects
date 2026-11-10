import { describe, expect, it, vi } from "vitest";

import {
  createArtifactExtractHandler,
  type ArtifactExtractDependencies,
} from "../handler";

import { isExtractableMimeType } from "@/services/artifacts/extraction";
import type { ParsedArtifact } from "@/services/artifacts/contract";
import { GeminiError } from "@/services/geminiClient";

const ARTIFACT: ParsedArtifact = {
  type: "text",
  title: "Deck",
  description: "",
};

function setup(
  subject: { uid: string } | null,
  limited: Response | null = null,
) {
  const dependencies = {
    authenticate: vi.fn(async () => subject),
    enforce: vi.fn(async () => limited),
    isConfigured: () => true,
    isExtractableMimeType,
    extractOne: vi.fn(async () => ARTIFACT),
    extractMany: vi.fn(async () => [ARTIFACT]),
  } satisfies ArtifactExtractDependencies;
  return { dependencies, POST: createArtifactExtractHandler(dependencies) };
}

const PDF = {
  data: Buffer.from("%PDF-1.4").toString("base64"),
  mimeType: "application/pdf",
  filename: "deck.pdf",
};

function request(body: string = JSON.stringify(PDF)): Request {
  return new Request("https://buffaloprojects.com/api/artifacts/extract", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: "Bearer token",
    },
    body,
  });
}

describe("POST /api/artifacts/extract", () => {
  it("rejects an anonymous caller before metering or calling the model", async () => {
    const { dependencies, POST } = setup(null);

    const response = await POST(request());

    expect(response.status).toBe(401);
    expect(dependencies.enforce).not.toHaveBeenCalled();
    expect(dependencies.extractOne).not.toHaveBeenCalled();
    expect(dependencies.extractMany).not.toHaveBeenCalled();
  });

  it("meters a signed-in Builder by uid and returns the extraction", async () => {
    const { dependencies, POST } = setup({ uid: "builder-1" });

    const response = await POST(request());

    expect(response.status).toBe(200);
    expect(dependencies.enforce).toHaveBeenCalledWith(
      "api.artifact-extract",
      "builder-1",
    );
    await expect(response.json()).resolves.toEqual({ artifact: ARTIFACT });
  });

  it("stops a signed-in Builder over budget before calling the model", async () => {
    const { dependencies, POST } = setup(
      { uid: "builder-1" },
      Response.json({ error: "Too many requests" }, { status: 429 }),
    );

    const response = await POST(request());

    expect(response.status).toBe(429);
    expect(dependencies.extractOne).not.toHaveBeenCalled();
  });

  it("says extraction is unavailable when the model isn't configured", async () => {
    const { dependencies } = setup({ uid: "builder-1" });
    const POST = createArtifactExtractHandler({
      ...dependencies,
      isConfigured: () => false,
    });

    const response = await POST(request());

    expect(response.status).toBe(503);
    expect(dependencies.enforce).not.toHaveBeenCalled();
  });

  it.each([
    ["malformed JSON", "{", 400],
    ["a missing file", JSON.stringify({ mimeType: "application/pdf" }), 400],
    [
      "an unsupported type",
      JSON.stringify({ ...PDF, mimeType: "application/zip" }),
      415,
    ],
    [
      "a file over 3 MB",
      JSON.stringify({ ...PDF, data: "A".repeat(4_200_000) }),
      413,
    ],
  ] as const)(
    "rejects %s without calling the model",
    async (_, body, status) => {
      const { dependencies, POST } = setup({ uid: "builder-1" });

      const response = await POST(request(body));

      expect(response.status).toBe(status);
      expect(dependencies.extractOne).not.toHaveBeenCalled();
      expect(dependencies.extractMany).not.toHaveBeenCalled();
    },
  );

  it("returns every project when asked for many", async () => {
    const { dependencies, POST } = setup({ uid: "builder-1" });

    const response = await POST(
      request(JSON.stringify({ ...PDF, multi: true })),
    );

    await expect(response.json()).resolves.toEqual({ artifacts: [ARTIFACT] });
    expect(dependencies.extractOne).not.toHaveBeenCalled();
  });

  it("falls back to one artifact when the multi pass finds none", async () => {
    const { dependencies, POST } = setup({ uid: "builder-1" });
    dependencies.extractMany.mockResolvedValueOnce([]);

    const response = await POST(
      request(JSON.stringify({ ...PDF, multi: true })),
    );

    await expect(response.json()).resolves.toEqual({ artifacts: [ARTIFACT] });
    expect(dependencies.extractOne).toHaveBeenCalledOnce();
  });

  it("asks the Builder to retry when the model is rate limited", async () => {
    const { dependencies, POST } = setup({ uid: "builder-1" });
    dependencies.extractOne.mockRejectedValueOnce(new GeminiError("busy", 429));

    const response = await POST(request());

    expect(response.status).toBe(429);
    expect(response.headers.get("Retry-After")).toBe("10");
  });

  it("reports any other model failure as unreadable", async () => {
    const { dependencies, POST } = setup({ uid: "builder-1" });
    dependencies.extractOne.mockRejectedValueOnce(new Error("boom"));

    const response = await POST(request());

    expect(response.status).toBe(502);
  });
});
