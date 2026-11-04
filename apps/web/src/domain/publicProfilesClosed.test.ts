import { afterEach, describe, expect, it, vi } from "vitest";

import { listPublicBuilderDirectory } from "@/composition/publicBuilderDirectory";
import {
  resolvePublicBuilderRecord,
  resolvePublicProjectRecord,
} from "@/composition/publicBuilderReads";
import { publicProfilesOpen } from "@/domain/publicProfiles";

// Closed is the production default: the variable is unset there.
const closeProfiles = () => vi.stubEnv("PUBLIC_PROFILES_OPEN", "");

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("builder profiles while closed", () => {
  it("stays closed unless the environment opens it", () => {
    closeProfiles();
    expect(publicProfilesOpen()).toBe(false);
    vi.stubEnv("PUBLIC_PROFILES_OPEN", "true");
    expect(publicProfilesOpen()).toBe(true);
  });

  it("lists no one in the directory or sitemap", async () => {
    closeProfiles();
    await expect(listPublicBuilderDirectory()).resolves.toEqual([]);
  });

  it("serves no profile, even a public one", async () => {
    closeProfiles();
    await expect(
      resolvePublicBuilderRecord({
        handle: "someone",
        siteUrl: "https://example.test",
        mode: "full",
      }),
    ).resolves.toEqual({ status: "not-found" });
  });

  it("serves no project page, even with a share token", async () => {
    closeProfiles();
    await expect(
      resolvePublicProjectRecord({
        handle: "someone",
        projectRef: "thing",
        token: "share",
      }),
    ).resolves.toEqual({ status: "not-found" });
  });
});
