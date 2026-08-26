import { describe, expect, it } from "vitest";
import {
  defaultHostedBaseUrl,
  hash,
  loginBaseUrl,
  localDateString,
  resolveRemotePath,
  stateProjectId,
} from "./cliWorkspace";

describe("CLI workspace state helpers", () => {
  it("uses stable local hashes and calendar dates", () => {
    expect(hash("Buffalo Projects")).toBe(hash("Buffalo Projects"));
    expect(hash("Buffalo Projects")).not.toBe(hash("buffalo projects"));
    expect(localDateString(new Date(2026, 0, 7))).toBe("2026-01-07");
  });

  it("resolves hosted login targets while preserving local sync paths", () => {
    const emptyOptions = {
      json: false,
      force: false,
      push: false,
      dryRun: false,
      yes: false,
      save: false,
      markdown: false,
      daysSet: false,
      global: false,
      git: false,
      quiet: false,
    };

    expect(loginBaseUrl(emptyOptions, {})).toBe(defaultHostedBaseUrl);
    expect(
      loginBaseUrl(
        { ...emptyOptions, remote: "https://example.test" },
        {},
      ),
    ).toBe("https://example.test");
    expect(
      resolveRemotePath(emptyOptions, {
        projectId: "project-1",
        syncState: "local-only",
        lastPushedHash: null,
        lastPulledHash: null,
        localHash: "local",
        remotePath: ".buffalo/remote.project.md",
        remoteHash: null,
      }),
    ).toContain(".buffalo/remote.project.md");
  });

  it("falls back to a local project identity when state is absent", () => {
    expect(stateProjectId(null)).toBe("local-project");
    expect(
      stateProjectId({
        projectId: "project-1",
        syncState: "synced",
        lastPushedHash: null,
        lastPulledHash: null,
        localHash: "local",
        remotePath: "remote.md",
        remoteHash: null,
      }),
    ).toBe("project-1");
  });
});

