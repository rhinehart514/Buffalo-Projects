import { afterEach, describe, expect, it, vi } from "vitest";

import { getJobRoles } from "../../_lib/roles";

import { generateMetadata } from "./page";

import { PUBLISHED_JOBS_SNAPSHOT } from "@/jobs/publishedSnapshot";

afterEach(() => vi.useRealTimers());

describe("Role page robots", () => {
  it("indexes a role page exactly when the sitemap lists it", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(PUBLISHED_JOBS_SNAPSHOT.generatedAt));
    const { roles } = await getJobRoles();
    const narrow = roles.find((role) => !role.indexable && role.openings >= 3);
    const listed = roles.find((role) => role.indexable);
    if (!narrow || !listed) {
      throw new Error("Expected roles on both sides of the minimum");
    }
    for (const role of [narrow, listed]) {
      await expect(
        generateMetadata({ params: Promise.resolve({ role: role.slug }) }),
      ).resolves.toMatchObject({
        robots: { index: role.indexable, follow: true },
      });
    }
  });
});
