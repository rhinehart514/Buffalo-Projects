import { describe, expect, it } from "vitest";

import { detectSource } from "./sourceDetection";

describe("detectSource", () => {
  it.each([
    ["", "empty", "Work record"],
    ["https://github.com/buffalo-projects/web", "github", "GitHub"],
    ["My product resume", "resume", "Resume"],
    ["https://example.com/jacob.pdf", "resume", "Resume"],
    ["https://linkedin.com/in/jacob", "linkedin", "LinkedIn"],
    ["https://docs.google.com/document/d/record", "document", "Document"],
    ["https://buffaloprojects.com/work", "website", "Website"],
    ["buffaloprojects.dev", "website", "Website"],
    ["Shipped the first owner workflow", "text", "Description"],
  ] as const)("classifies %j as %s", (input, kind, label) => {
    const source = detectSource(input);

    expect(source).toMatchObject({ kind, label });
    expect(source.helper).not.toHaveLength(0);
    expect(source.nextAction).not.toHaveLength(0);
  });
});
