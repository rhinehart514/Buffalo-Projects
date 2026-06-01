import { describe, expect, it } from "vitest";

import { readFileList } from "../readDroppedFiles";

function file(name: string, text: string, type = "text/plain"): File {
  return {
    name,
    type,
    webkitRelativePath: "",
    text: async () => text,
  } as unknown as File;
}

describe("readDroppedFiles", () => {
  it("reads safe text files and skips local secrets", async () => {
    const result = await readFileList([
      file("README.md", "Built an agent intake workflow."),
      file(".env", "API_KEY=secret"),
      file(".npmrc", "//registry.npmjs.org/:_authToken=secret"),
      file("github-token.txt", "ghp_secret"),
    ] as unknown as FileList);

    expect(result.text).toContain("Built an agent intake workflow.");
    expect(result.text).not.toContain("API_KEY");
    expect(result.text).not.toContain("_authToken");
    expect(result.text).not.toContain("ghp_secret");
    expect(result.included).toEqual(["README.md"]);
    expect(result.skipped).toEqual([".env", ".npmrc", "github-token.txt"]);
  });
});
