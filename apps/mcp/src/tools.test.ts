import { afterEach, describe, expect, it, vi } from "vitest";
import { buffaloTools } from "./tools";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("buffalo.scan_repo root boundary", () => {
  it("rejects an implicit process working directory", async () => {
    vi.stubEnv("BUFFALO_SCAN_CWD", "");

    await expect(
      buffaloTools["buffalo.scan_repo"].handler({}),
    ).rejects.toThrow("requires an explicit cwd");
  });

  it("rejects an unsafe explicit root before scanning", async () => {
    await expect(
      buffaloTools["buffalo.scan_repo"].handler({ cwd: "/" }),
    ).rejects.toThrow("filesystem root");
  });
});
