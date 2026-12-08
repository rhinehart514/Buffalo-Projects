import { describe, expect, it } from "vitest";

import { createBuilderOgHandler } from "../../../../builder/[handle]/image";
import { createProjectOgHandler } from "../image";

import type { ProjectPage } from "@/projectRecord/publicRead";

const page: ProjectPage = {
  isOwner: false,
  builder: {
    handle: "ana",
    name: "Ana",
    bio: null,
    avatarUrl: null,
    links: { website: null, github: null, linkedin: null, twitter: null },
    contact: null,
    path: "/b/ana",
  },
  project: {
    id: "p1",
    name: "Lamp",
    description: "A lamp.",
    stage: "live",
    picture: null,
    visibility: "public",
    status: "active",
    lastSourcedAt: null,
    path: "/b/ana/p1",
    sources: [],
    facts: [],
    lines: [],
  },
};

const cacheOf = (response: Response) => response.headers.get("Cache-Control");

describe("share images", () => {
  it("caches a public project's image and falls back privately otherwise", async () => {
    const params = {
      params: Promise.resolve({ handle: "ana", projectId: "p1" }),
    };
    const shown = await createProjectOgHandler(async () => page)(
      new Request("https://x.test"),
      params,
    );
    expect(cacheOf(shown)).toContain("public");
    const hidden = await createProjectOgHandler(async () => null)(
      new Request("https://x.test"),
      params,
    );
    expect(cacheOf(hidden)).toBe("private, no-store");
  });

  it("falls back privately for a builder nobody may see", async () => {
    const response = await createBuilderOgHandler(async () => null)(
      new Request("https://x.test"),
      { params: Promise.resolve({ handle: "ana" }) },
    );
    expect(cacheOf(response)).toBe("private, no-store");
  });
});
