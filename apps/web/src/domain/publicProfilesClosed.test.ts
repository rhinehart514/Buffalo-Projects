import { afterEach, describe, expect, it, vi } from "vitest";

import { publicProfilesOpen } from "@/domain/publicProfiles";
import { builderPublicPages } from "@/profile/public/publicPages";
import {
  listPublicBuilders,
  readBuilderPage,
  readProjectPage,
} from "@/projectRecord/publicRead";
import { createFirestoreFixture } from "@/test/firestoreFixture";

// Production sets PUBLIC_PROFILES_OPEN to "true"; unset, everything closes again.
const closeProfiles = () => vi.stubEnv("PUBLIC_PROFILES_OPEN", "");

afterEach(() => {
  vi.unstubAllEnvs();
});

function seeded() {
  const fixture = createFirestoreFixture();
  fixture.seed("builders/u1", {
    name: "Someone",
    handle: "someone",
    privacy: "public",
  });
  fixture.seed("handleIndex/someone", { uid: "u1" });
  return fixture.db;
}

describe("builder profiles", () => {
  it("open only when the environment says so", () => {
    closeProfiles();
    expect(publicProfilesOpen()).toBe(false);
    vi.stubEnv("PUBLIC_PROFILES_OPEN", "true");
    expect(publicProfilesOpen()).toBe(true);
  });

  it("serve a public builder to visitors while open", async () => {
    vi.stubEnv("PUBLIC_PROFILES_OPEN", "true");
    const page = await readBuilderPage(seeded(), "someone", null);
    expect(page).toMatchObject({ builder: { handle: "someone" } });
  });

  describe("while closed", () => {
    it("serve no profile or project to a visitor, even a public one", async () => {
      closeProfiles();
      const db = seeded();
      await expect(readBuilderPage(db, "someone", null)).resolves.toBeNull();
      await expect(
        readProjectPage(db, "someone", "thing", null),
      ).resolves.toBeNull();
    });

    it("still serve the owner their own page", async () => {
      closeProfiles();
      const page = await readBuilderPage(seeded(), "someone", "u1");
      expect(page).toMatchObject({ isOwner: true });
    });

    it("list no one in the directory or sitemap", async () => {
      closeProfiles();
      await expect(
        listPublicBuilders(seeded(), { limit: 10 }),
      ).resolves.toEqual({ builders: [], nextCursor: null });
      const pages = await builderPublicPages(async () => []);
      expect(pages.map((page) => page.path)).toEqual(["/builders"]);
    });
  });
});
