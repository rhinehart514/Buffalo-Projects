import { afterEach, describe, expect, it, vi } from "vitest";

import { listPublicBuilderDirectory } from "@/composition/publicBuilderDirectory";
import {
  resolvePublicBuilderRecord,
  resolvePublicProjectRecord,
} from "@/composition/publicBuilderReads";
import { getDiscoveryBuilderProfileByHandle } from "@/discovery/discoverySearchService";
import { publicProfilesOpen } from "@/domain/publicProfiles";
import { getPublicExhibit } from "@/exhibits/service";
import { getPublicAsk, listPublicAsks } from "@/projectAsks/service";
import {
  currentPublicProject,
  currentPublicProjects,
} from "@/projects/authority";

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

  it("treats no Project as public, so asks, exhibits and weekly production close", async () => {
    closeProfiles();
    const reference = { ownerId: "owner", projectId: "thing" };
    await expect(
      currentPublicProject(reference, "print", undefined, () => "print"),
    ).resolves.toBe(false);
    await expect(
      currentPublicProjects(
        [{ reference, fingerprint: "print" }],
        undefined,
        () => "print",
      ),
    ).resolves.toEqual([false]);
    await expect(getPublicAsk("ask1")).resolves.toBeNull();
    await expect(listPublicAsks(null)).resolves.toMatchObject({ asks: [] });
    await expect(getPublicExhibit("exhibit1")).resolves.toBeNull();
  });

  it("lets no organization find a builder", async () => {
    closeProfiles();
    await expect(
      getDiscoveryBuilderProfileByHandle("someone"),
    ).resolves.toBeNull();
  });
});
