import { homedir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  bearerToken,
  isUnsafeScanRoot,
  normalizeHostUrl,
  realScanRoot,
  redactedRootLabel,
  sourceKeyForRoot,
} from "./security";

describe("MCP adapter security helpers", () => {
  it("normalizes GitHub URL forms to one stable identity", () => {
    expect(normalizeHostUrl("git+git@github.com:Example/Repo.git")).toBe(
      "https://github.com/example/repo",
    );
    expect(normalizeHostUrl("HTTPS://github.com/Example/Repo///")).toBe(
      "https://github.com/example/repo",
    );
    expect(normalizeHostUrl("https://example.com/Path/")).toBe(
      "https://example.com/path",
    );
  });

  it("parses only bearer credentials and never invents one", () => {
    expect(bearerToken("Bearer bp_secret")).toBe("bp_secret");
    expect(bearerToken("basic bp_secret")).toBeUndefined();
    expect(bearerToken(["Bearer first", "Bearer second"])).toBe("first");
  });

  it("refuses sensitive roots and redacts home-relative labels", () => {
    expect(isUnsafeScanRoot("/")).toContain("filesystem root");
    expect(isUnsafeScanRoot(join(homedir(), ".ssh"))).toContain("sensitive");
    expect(redactedRootLabel(join(homedir(), "Projects", "buffalo"))).toBe(
      "~/Projects/buffalo",
    );
    expect(realScanRoot(join(homedir(), ".ssh")).error).toContain("sensitive");
  });

  it("uses a short deterministic root key instead of embedding local paths", () => {
    const key = sourceKeyForRoot("/Users/example/Projects/app");

    expect(key).toMatch(/^root:[a-f0-9]{12}$/);
    expect(key).toBe(sourceKeyForRoot("/Users/example/Projects/app"));
    expect(key).not.toContain("Projects");
  });
});
