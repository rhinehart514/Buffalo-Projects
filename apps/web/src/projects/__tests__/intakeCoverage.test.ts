import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  createProjectFromArtifact,
  intakeCoverOwner,
  uploadIntakeCover,
} from "../intake";
import type { ParsedArtifact } from "@/services/artifacts/contract";
import {
  mockAuthSignedIn,
  mockAuthSignedOut,
  mockRef,
  mockUploadBytesResumable,
} from "@/test/setup/firebase-mocks";

const artifact: ParsedArtifact = {
  type: "github",
  title: " App ",
  description: " Useful work ",
  sourceUrl: "https://github.com/owner/app",
  evidenceLinks: ["", "https://app.test/proof"],
  metadata: {
    owner: "owner",
    repo: "app",
    stars: 0,
    forks: 0,
    language: null,
    topics: Array.from({ length: 10 }, (_, index) => `topic${index}`),
    defaultBranch: "main",
    isPrivate: true,
    pushedAt: null,
  },
};
beforeEach(() => mockAuthSignedIn());
afterEach(() => {
  mockAuthSignedIn();
  vi.unstubAllGlobals();
});

describe("artifact intake", () => {
  it("requires sign-in before creating a private project or selecting a cover owner", async () => {
    mockAuthSignedOut();
    let sent = false;
    vi.stubGlobal("fetch", async () => {
      sent = true;
      return Response.json({});
    });
    expect(await createProjectFromArtifact(artifact)).toEqual({
      error: "Sign in required.",
    });
    expect(await intakeCoverOwner()).toEqual({ error: "Sign in required." });
    expect(sent).toBe(false);
  });

  it("creates private GitHub projects and adds a private work entry with the returned id", async () => {
    const writes: Array<{ url: string; body: unknown }> = [];
    vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
      expect(new Headers(init.headers).get("Authorization")).toBe(
        "Bearer test-token",
      );
      writes.push({ url, body: JSON.parse(String(init.body)) });
      return Response.json({ project: { id: "app" } });
    });
    expect(
      await createProjectFromArtifact(artifact, {
        coverImageUrl: "https://app.test/cover.png",
      }),
    ).toEqual({ created: { id: "app", title: "App" } });
    expect(writes).toEqual([
      {
        url: "/api/builder/projects",
        body: {
          title: "App",
          description: "Useful work",
          githubRepoUrl: artifact.sourceUrl,
          privacy: "private",
          primarySkills: artifact.metadata!.topics.slice(0, 8),
          evidenceBindings: { customUrls: ["https://app.test/proof"] },
          coverImageUrl: "https://app.test/cover.png",
        },
      },
      {
        url: "/api/builder/work-entries",
        body: {
          title: "Added App",
          projectId: "app",
          sourceUrl: artifact.sourceUrl,
          visibility: "private",
        },
      },
    ]);
    expect(await intakeCoverOwner()).toMatchObject({
      owner: { uid: "test-user-id" },
    });
  });

  it.each([429, 500])(
    "returns actionable errors for failed creation (%s)",
    async (status) => {
      vi.stubGlobal("fetch", async () => new Response(null, { status }));
      expect(await createProjectFromArtifact(artifact)).toEqual({
        error:
          status === 429
            ? "Rate limit hit — wait a minute and try again."
            : "Couldn't create the project. Try again.",
      });
    },
  );

  it("normalizes a plain URL and tolerates a success body without a project id", async () => {
    vi.stubGlobal("fetch", async (_url: string, init: RequestInit) => {
      expect(JSON.parse(String(init.body))).toEqual({
        title: "Untitled project — give it a name",
        projectUrl: "https://app.test",
        privacy: "private",
        primarySkills: [],
        evidenceBindings: { customUrls: [] },
      });
      return new Response("invalid JSON");
    });
    expect(
      await createProjectFromArtifact({
        type: "url",
        title: " ",
        description: "",
        sourceUrl: "https://app.test",
      }),
    ).toEqual({
      created: { id: null, title: "Untitled project — give it a name" },
    });
  });

  it("keeps the created project when the nonblocking work entry fails", async () => {
    vi.stubGlobal("fetch", async (url: string) => {
      if (url.endsWith("work-entries")) {
        throw new Error("offline");
      }
      return Response.json({ project: { id: "app" } });
    });
    expect(await createProjectFromArtifact(artifact)).toEqual({
      created: { id: "app", title: "App" },
    });
  });
});

describe("intake cover upload", () => {
  it("writes under the signed-in owner's pending path, reports progress and returns the download URL", async () => {
    const result = await intakeCoverOwner();
    if (!result.owner) {
      throw new Error("expected a signed-in cover owner");
    }
    const progress: number[] = [];
    const file = new File(["12345678"], "Cover.PNG", { type: "image/png" });

    const url = await uploadIntakeCover(file, result.owner, (percent) =>
      progress.push(percent),
    );

    expect(url).toBe("https://example.com/mock-download-url");
    expect(progress).toEqual([50]);
    const [, path] = mockRef.mock.calls.at(-1) ?? [];
    expect(path).toMatch(
      new RegExp(
        `^project-images/${result.owner.uid}/pending-\\d+/\\d+\\.png$`,
      ),
    );
    expect(mockUploadBytesResumable.mock.calls.at(-1)?.[2]).toEqual({
      contentType: "image/png",
    });
  });

  it("rejects when storage refuses the upload", async () => {
    const result = await intakeCoverOwner();
    if (!result.owner) {
      throw new Error("expected a signed-in cover owner");
    }
    mockUploadBytesResumable.mockImplementationOnce(() => ({
      snapshot: { ref: {} },
      on: (_event, _next, error) => error(new Error("storage/unauthorized")),
    }));

    await expect(
      uploadIntakeCover(new File(["x"], "cover"), result.owner, () => {}),
    ).rejects.toThrow("storage/unauthorized");
  });
});
