import { afterEach, describe, expect, it, vi } from "vitest";

import {
  extractArtifactFromFile,
  extractArtifactsFromFile,
} from "./extraction";

const input = { data: "document", mimeType: "text/plain", filename: "work.md" };

function modelOutput<T>(value: T) {
  vi.stubEnv("GEMINI_API_KEY", "test-key");
  vi.stubGlobal(
    "fetch",
    vi.fn(
      async () =>
        new Response(
          JSON.stringify({
            candidates: [
              { content: { parts: [{ text: JSON.stringify(value) }] } },
            ],
          }),
        ),
    ),
  );
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("artifact extraction contract", () => {
  it("shares normalization while preserving each extraction path's source selection", async () => {
    const project = {
      title: "  A useful project  ",
      description: "",
      skills: [" TypeScript ", 42, ""],
      category: "software",
      evidenceLinks: [
        "javascript:bad()",
        "https://demo.example.test",
        "https://github.com/team/project",
      ],
    };
    modelOutput(project);
    expect(await extractArtifactFromFile(input)).toMatchObject({
      type: "text",
      title: "A useful project",
      description: "TypeScript",
      category: "software",
      sourceUrl: "https://demo.example.test",
      enriched: true,
    });
    modelOutput({ projects: [project, project] });
    expect(await extractArtifactsFromFile(input)).toEqual([
      expect.objectContaining({
        type: "github",
        title: "A useful project",
        description: "TypeScript",
        sourceUrl: "https://github.com/team/project",
      }),
    ]);
  });

  it("rejects malformed model fields before string normalization", async () => {
    modelOutput({ title: 42 });
    await expect(extractArtifactFromFile(input)).rejects.toThrow();
  });

  it("keeps the filename fallback and absent optional evidence", async () => {
    modelOutput({
      title: null,
      description: null,
      skills: null,
      evidenceLinks: null,
    });
    expect(await extractArtifactFromFile(input)).toMatchObject({
      type: "text",
      title: "work",
      description: "",
      enriched: false,
    });
  });
});
