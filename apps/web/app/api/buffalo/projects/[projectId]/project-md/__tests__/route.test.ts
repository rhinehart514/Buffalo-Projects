import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/builders/requestAuth", () => ({
  verifyBuilderSubject: vi.fn(),
}));

vi.mock("@/lib/http/apiKeyAuth", () => ({
  verifyApiKey: vi.fn(),
}));

vi.mock("@/projects/repository", () => ({
  getProject: vi.fn(),
  resolveEditableProject: vi.fn(),
  resolveReadableProject: vi.fn(),
}));
vi.mock("@/projects/service", () => ({
  updateProject: vi.fn(),
}));

vi.mock("@/utils/logger", () => ({
  logger: {
    error: vi.fn(),
  },
}));

import { GET, PUT } from "../route";

import { verifyBuilderSubject } from "@/builders/requestAuth";
import { verifyApiKey } from "@/lib/http/apiKeyAuth";
import * as asks from "@/projectAsks/service";
import { ProjectWriteConflictError } from "@/projects/errors";
import {
  getProject,
  resolveEditableProject,
  resolveReadableProject,
} from "@/projects/repository";
import { updateProject } from "@/projects/service";

const draftAsksFromFile = vi
  .spyOn(asks, "draftAsksFromFile")
  .mockResolvedValue({ drafted: 1, skipped: [] });
const mockUser = { uid: "builder-1", email: "builder@example.com" };
const context = { params: Promise.resolve({ projectId: "project-1" }) };
const existingProject = {
  id: "project-1",
  builderId: "builder-1",
  title: "Launch Kit",
  description:
    "I built a launch kit that helps student founders prepare a credible work record.",
  privacy: "private",
  stage: "building",
  category: "software",
  primarySkills: ["React"],
  proofStatements: ["Built the first draft.", "Collected reviewer feedback."],
  createdAt: new Date("2026-05-01T00:00:00Z"),
  lastActiveAt: new Date("2026-05-02T00:00:00Z"),
};

function request(method: string, body?: unknown) {
  return new Request(
    "http://localhost/api/buffalo/projects/project-1/project-md",
    {
      method,
      headers: {
        Authorization: "Bearer mock-token",
        "Content-Type": "application/json",
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    },
  );
}

describe("/api/buffalo/projects/[projectId]/project-md", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(verifyBuilderSubject).mockResolvedValue(mockUser as any);
    vi.mocked(verifyApiKey).mockResolvedValue(null);
    vi.mocked(getProject).mockResolvedValue(existingProject as any);
    vi.mocked(resolveReadableProject).mockResolvedValue({
      project: existingProject,
      storageOwnerId: "builder-1",
      isStorageOwner: true,
      access: "owner",
    } as any);
    vi.mocked(resolveEditableProject).mockResolvedValue({
      project: existingProject,
      storageOwnerId: "builder-1",
      isStorageOwner: true,
    } as any);
    vi.mocked(updateProject).mockResolvedValue(undefined);
  });

  it("returns project.md plus a hash for authenticated users", async () => {
    const response = await GET(request("GET"), context);
    const data = (await response.json()) as {
      markdown?: string;
      hash?: string;
    };

    expect(response.status).toBe(200);
    expect(data.markdown).toContain("# Launch Kit");
    expect(data.hash).toMatch(/^[a-f0-9]{64}$/);
  });

  it("allows API keys for CLI sync reads", async () => {
    vi.mocked(verifyBuilderSubject).mockResolvedValue(null);
    vi.mocked(verifyApiKey).mockResolvedValue(mockUser);

    const response = await GET(request("GET"), context);

    expect(response.status).toBe(200);
    expect(resolveReadableProject).toHaveBeenCalledWith(
      "project-1",
      "builder-1",
    );
  });

  it("updates project fields from markdown", async () => {
    vi.mocked(getProject).mockResolvedValueOnce({
      ...existingProject,
      title: "Updated Kit",
    } as any);

    const response = await PUT(
      request("PUT", {
        markdown: [
          "# Updated Kit",
          "",
          "## Summary",
          "I built an updated launch kit for students preparing credible work records.",
          "",
          "## What this shows",
          "- Built a cleaner proof flow.",
          "- Added evidence guidance.",
          "",
          "## Evidence",
          "- https://github.com/example/launch-kit",
          "",
          "## Skills demonstrated",
          "- Product writing: clarified the narrative.",
          "",
          "### Need: A mentor's read",
          "I want feedback from a mentor.",
          "",
        ].join("\n"),
      }),
      context,
    );

    expect(response.status).toBe(200);
    expect(updateProject).toHaveBeenCalledWith(
      "builder-1",
      "project-1",
      "builder-1",
      expect.objectContaining({
        title: "Updated Kit",
        githubRepoUrl: "https://github.com/example/launch-kit",
      }),
      expect.objectContaining({ deleteFields: expect.any(Array) }),
    );
    expect(vi.mocked(updateProject).mock.calls[0]?.[3]).not.toHaveProperty(
      "currentAsk",
    );
    // An ask in the file becomes a private draft; the owner publishes it on the site.
    expect(draftAsksFromFile).toHaveBeenCalledWith(
      "builder-1",
      "builder-1",
      "project-1",
      [
        {
          kind: "need",
          title: "A mentor's read",
          text: "I want feedback from a mentor.",
          reach: null,
        },
      ],
    );
  });

  it.each(["public", "link"] as const)(
    "preserves %s visibility because project.md/v0.1 has no privacy field",
    async (privacy) => {
      vi.mocked(getProject).mockResolvedValueOnce({
        ...existingProject,
        privacy,
      } as any);
      vi.mocked(resolveEditableProject).mockResolvedValueOnce({
        project: { ...existingProject, privacy },
        storageOwnerId: "builder-1",
        isStorageOwner: true,
      } as any);

      const response = await PUT(
        request("PUT", {
          markdown: "# Updated Kit\n\n## Summary\nStill public.",
        }),
        context,
      );

      expect(response.status).toBe(200);
      const update = vi.mocked(updateProject).mock.calls[0]?.[3];
      expect(update).not.toHaveProperty("privacy");
    },
  );

  it("refuses stale writes without force", async () => {
    const response = await PUT(
      request("PUT", {
        markdown: "# Updated Kit",
        lastPulledHash: "stale",
      }),
      context,
    );
    const data = (await response.json()) as { error?: string; hash?: string };

    expect(response.status).toBe(409);
    expect(data.error).toContain("changed since last pull");
    expect(data.hash).toMatch(/^[a-f0-9]{64}$/);
    expect(updateProject).not.toHaveBeenCalled();
  });

  it("refuses a write when the Project changes inside the write transaction", async () => {
    const initialRead = await GET(request("GET"), context);
    const initial = (await initialRead.json()) as {
      markdown: string;
      hash: string;
    };
    const concurrentProject = {
      ...existingProject,
      title: "Concurrent edit",
      lastActiveAt: new Date("2026-05-03T00:00:00Z"),
    };
    vi.mocked(updateProject).mockRejectedValueOnce(
      new ProjectWriteConflictError(),
    );
    vi.mocked(getProject).mockResolvedValueOnce(concurrentProject as any);

    const response = await PUT(
      request("PUT", {
        markdown: "# Local edit\n\n## Summary\nLocal work.",
        lastPulledHash: initial.hash,
      }),
      context,
    );
    const data = (await response.json()) as { error?: string; hash?: string };

    expect(response.status).toBe(409);
    expect(data.error).toContain("changed since last pull");
    expect(data.hash).toMatch(/^[a-f0-9]{64}$/);
    expect(data.hash).not.toBe(initial.hash);
    expect(updateProject).toHaveBeenCalledWith(
      "builder-1",
      "project-1",
      "builder-1",
      expect.any(Object),
      expect.objectContaining({ expectedProject: existingProject }),
    );
  });

  it("rejects Markdown that cannot become a canonical Project", async () => {
    const response = await PUT(
      request("PUT", {
        markdown: [
          "# Launch Kit",
          "",
          "## Summary",
          "A valid summary.",
          "",
          "## Milestones",
          "- An undated milestone",
        ].join("\n"),
      }),
      context,
    );
    const data = (await response.json()) as {
      error?: string;
      issues?: Array<{ path: string }>;
    };

    expect(response.status).toBe(400);
    expect(data.error).toBe("Invalid project.md");
    expect(data.issues).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ path: "milestones.0.date" }),
      ]),
    );
    expect(updateProject).not.toHaveBeenCalled();
  });

  it("routes co-owner reads and writes through the storage-home Project", async () => {
    vi.mocked(verifyBuilderSubject).mockResolvedValue({
      uid: "co-owner",
    } as any);
    vi.mocked(resolveReadableProject).mockResolvedValueOnce({
      project: existingProject,
      storageOwnerId: "storage-owner",
      isStorageOwner: false,
      access: "co_owner",
    } as any);
    vi.mocked(resolveEditableProject).mockResolvedValueOnce({
      project: existingProject,
      storageOwnerId: "storage-owner",
      isStorageOwner: false,
    } as any);
    vi.mocked(getProject).mockResolvedValueOnce(existingProject as any);

    expect((await GET(request("GET"), context)).status).toBe(200);
    expect(
      (
        await PUT(
          request("PUT", { markdown: "# Shared update\n\n## Summary\nDone." }),
          context,
        )
      ).status,
    ).toBe(200);
    expect(updateProject).toHaveBeenCalledWith(
      "storage-owner",
      "project-1",
      "co-owner",
      expect.objectContaining({ title: "Shared update" }),
      expect.objectContaining({ deleteFields: expect.any(Array) }),
    );
    expect(getProject).toHaveBeenCalledWith("storage-owner", "project-1");
  });

  it("allows collaborator reads but denies collaborator writes", async () => {
    vi.mocked(verifyBuilderSubject).mockResolvedValue({
      uid: "collaborator",
    } as any);
    vi.mocked(resolveReadableProject).mockResolvedValueOnce({
      project: existingProject,
      storageOwnerId: "builder-1",
      isStorageOwner: false,
      access: "collaborator",
    } as any);
    vi.mocked(resolveEditableProject).mockResolvedValueOnce(null);

    expect((await GET(request("GET"), context)).status).toBe(200);
    expect(
      (
        await PUT(
          request("PUT", { markdown: "# Unauthorized update" }),
          context,
        )
      ).status,
    ).toBe(404);
    expect(updateProject).not.toHaveBeenCalled();
  });

  it("does not serialize or overwrite an encrypted Project whose ciphertext is unavailable", async () => {
    vi.mocked(resolveReadableProject).mockResolvedValueOnce(null);
    vi.mocked(resolveEditableProject).mockResolvedValueOnce(null);

    const read = await GET(request("GET"), context);
    const write = await PUT(
      request("PUT", {
        markdown: "# Placeholder must never replace ciphertext",
        force: true,
      }),
      context,
    );

    expect(read.status).toBe(404);
    expect(write.status).toBe(404);
    expect(updateProject).not.toHaveBeenCalled();
    expect(getProject).not.toHaveBeenCalled();
  });

  it("keeps GET to PUT to GET semantics and hash stable", async () => {
    const richProject = {
      ...existingProject,
      templateType: "engineering",
      stage: "testing",
      category: "software",
      primarySkills: ["React", "Research"],
      skillEvidence: [
        { skill: "Research", evidence: "Twelve interviews", source: "github" },
      ],
      projectUrl: "https://example.com/demo",
      githubRepoUrl: "https://github.com/example/launch-kit",
      coverImageUrl: "https://example.com/cover.png",
      evidenceBindings: {
        githubRepo: "example/launch-kit",
        customUrls: ["https://example.com/source"],
      },
      evidence: [
        {
          id: "evidence-stable",
          type: "doc",
          source: "research-notes.md",
          caption: "Interview notes",
          milestoneId: "milestone-stable",
        },
      ],
      milestones: [
        {
          id: "milestone-stable",
          date: "2026-05-02",
          title: "Tested the flow",
          note: "Five builders completed it",
        },
      ],
    };
    vi.mocked(resolveReadableProject).mockResolvedValue({
      project: richProject,
      storageOwnerId: "builder-1",
      isStorageOwner: true,
      access: "owner",
    } as any);
    vi.mocked(resolveEditableProject).mockResolvedValue({
      project: richProject,
      storageOwnerId: "builder-1",
      isStorageOwner: true,
    } as any);

    let persisted = richProject as any;
    vi.mocked(updateProject).mockImplementation(
      async (_owner, _id, _actor, update) => {
        persisted = { ...persisted, ...update };
      },
    );
    vi.mocked(getProject).mockImplementation(async () => persisted);

    const firstRead = await GET(request("GET"), context);
    const first = (await firstRead.json()) as {
      markdown: string;
      hash: string;
    };
    const write = await PUT(
      request("PUT", {
        markdown: first.markdown,
        lastPulledHash: first.hash,
      }),
      context,
    );
    const written = (await write.json()) as {
      markdown: string;
      hash: string;
    };

    expect(write.status).toBe(200);
    expect(written).toMatchObject(first);
    expect(persisted).toMatchObject({
      templateType: "engineering",
      stage: "testing",
      category: "software",
      primarySkills: ["React", "Research"],
      skillEvidence: [
        expect.objectContaining({
          skill: "Research",
          source: "github",
        }),
      ],
      projectUrl: "https://example.com/demo",
      githubRepoUrl: "https://github.com/example/launch-kit",
      coverImageUrl: "https://example.com/cover.png",
      evidenceBindings: {
        githubRepo: "example/launch-kit",
        customUrls: ["https://example.com/source"],
      },
      evidence: [expect.objectContaining({ id: "evidence-stable" })],
      milestones: [
        expect.objectContaining({
          id: "milestone-stable",
          note: "Five builders completed it",
        }),
      ],
    });

    const secondRead = await GET(request("GET"), context);
    await expect(secondRead.json()).resolves.toMatchObject(first);
  });

  it("keeps an encrypted Project semantically stable through unchanged GET to PUT to GET", async () => {
    const encryptedProject = {
      ...existingProject,
      privacy: "encrypted",
      description: "Decrypted owner-only launch context.",
    };
    vi.mocked(resolveReadableProject).mockResolvedValue({
      project: encryptedProject,
      storageOwnerId: "builder-1",
      isStorageOwner: true,
      access: "owner",
    } as any);
    vi.mocked(resolveEditableProject).mockResolvedValue({
      project: encryptedProject,
      storageOwnerId: "builder-1",
      isStorageOwner: true,
    } as any);

    let persisted = encryptedProject as any;
    vi.mocked(updateProject).mockImplementation(
      async (_owner, _id, _actor, update) => {
        persisted = { ...persisted, ...update };
      },
    );
    vi.mocked(getProject).mockImplementation(async () => persisted);

    const first = (await (await GET(request("GET"), context)).json()) as {
      markdown: string;
      hash: string;
    };
    const write = await PUT(
      request("PUT", {
        markdown: first.markdown,
        lastPulledHash: first.hash,
      }),
      context,
    );
    const written = (await write.json()) as {
      markdown: string;
      hash: string;
    };

    expect(write.status).toBe(200);
    expect(written).toMatchObject(first);
    const update = vi.mocked(updateProject).mock.calls[0]?.[3];
    expect(update).toMatchObject({
      description: "Decrypted owner-only launch context.",
    });
    expect(update).not.toHaveProperty("privacy");

    await expect(
      (await GET(request("GET"), context)).json(),
    ).resolves.toMatchObject(first);
  });

  it("explicitly clears adapter-owned optional fields without touching metrics or authority", async () => {
    const projectWithAdapterFields = {
      ...existingProject,
      templateType: "engineering",
      stage: "testing",
      category: "software",
      projectUrl: "https://example.com/demo",
      githubRepoUrl: "https://github.com/example/launch-kit",
      coverImageUrl: "https://example.com/cover.png",
      metricLabel: "Users",
      metricValue: "42",
      evidenceBindings: { githubRepo: "example/launch-kit" },
    };
    vi.mocked(resolveEditableProject).mockResolvedValueOnce({
      project: projectWithAdapterFields,
      storageOwnerId: "builder-1",
      isStorageOwner: true,
    } as any);
    vi.mocked(getProject).mockResolvedValueOnce(existingProject as any);

    const response = await PUT(
      request("PUT", {
        markdown: [
          "# Launch Kit",
          "",
          "## Summary",
          existingProject.description,
          "",
          "<!-- buffalo",
          "template:",
          "category:",
          "stage:",
          "github-binding:",
          "schema: project.md/v0.1",
          "buffalo -->",
        ].join("\n"),
      }),
      context,
    );

    expect(response.status).toBe(200);
    const [, , , update, options] = vi.mocked(updateProject).mock.calls[0]!;
    // A stored stage is never cleared or written; the Grid decides Stage.
    expect(options?.deleteFields).toEqual([
      "templateType",
      "category",
      "projectUrl",
      "githubRepoUrl",
      "coverImageUrl",
    ]);
    expect(update).not.toHaveProperty("metricLabel");
    expect(update).not.toHaveProperty("metricValue");
    expect(update).not.toHaveProperty("privacy");
    expect(update).not.toHaveProperty("pageConfig");
    expect(update.evidenceBindings).toEqual({ customUrls: [] });
  });

  it("keeps nested IDs unique across edits, reordering, and insertions", async () => {
    const projectWithNestedIdentity = {
      ...existingProject,
      evidence: [
        { id: "evidence-1", type: "file", source: "a.txt" },
        { id: "evidence-2", type: "file", source: "b.txt" },
      ],
      milestones: [
        { id: "milestone-1", date: "2026-05-01", title: "First" },
        { id: "milestone-2", date: "2026-05-02", title: "Second" },
      ],
    };
    vi.mocked(resolveEditableProject).mockResolvedValueOnce({
      project: projectWithNestedIdentity,
      storageOwnerId: "builder-1",
      isStorageOwner: true,
    } as any);
    vi.mocked(getProject).mockResolvedValueOnce(existingProject as any);

    const response = await PUT(
      request("PUT", {
        markdown: [
          "# Launch Kit",
          "",
          "## Summary",
          existingProject.description,
          "",
          "## Evidence",
          "- Evidence file: b.txt",
          "- Evidence file: c.txt",
          "- Evidence file: a.txt",
          "",
          "## Milestones",
          "- 2026-05-02 - Second",
          "- 2026-05-01 - First, edited",
        ].join("\n"),
      }),
      context,
    );

    expect(response.status).toBe(200);
    const update = vi.mocked(updateProject).mock.calls[0]?.[3];
    expect(update?.evidence?.map((item) => item.id)).toEqual([
      "evidence-2",
      "evidence-3",
      "evidence-1",
    ]);
    expect(update?.milestones?.map((item) => item.id)).toEqual([
      "milestone-2",
      "milestone-3",
    ]);
    expect(new Set(update?.evidence?.map((item) => item.id)).size).toBe(3);
    expect(new Set(update?.milestones?.map((item) => item.id)).size).toBe(2);
  });

  it("does not transfer deleted nested identity or provenance to an insertion", async () => {
    const createdA = new Date("2026-05-01T12:00:00Z");
    const createdB = new Date("2026-05-02T12:00:00Z");
    const projectWithNestedIdentity = {
      ...existingProject,
      evidence: [
        {
          id: "evidence-1",
          type: "file",
          source: "a.txt",
          milestoneId: "milestone-1",
          createdAt: createdA,
        },
        {
          id: "evidence-2",
          type: "file",
          source: "b.txt",
          milestoneId: "milestone-2",
          createdAt: createdB,
        },
      ],
      milestones: [
        { id: "milestone-1", date: "2026-05-01", title: "First" },
        { id: "milestone-2", date: "2026-05-02", title: "Second" },
      ],
    };
    vi.mocked(resolveEditableProject).mockResolvedValueOnce({
      project: projectWithNestedIdentity,
      storageOwnerId: "builder-1",
      isStorageOwner: true,
    } as any);
    vi.mocked(getProject).mockResolvedValueOnce(existingProject as any);

    const response = await PUT(
      request("PUT", {
        markdown: [
          "# Launch Kit",
          "",
          "## Summary",
          existingProject.description,
          "",
          "## Evidence",
          "- Evidence file: b.txt",
          "- Evidence file: c.txt",
          "",
          "## Milestones",
          "- 2026-05-02 - Second",
          "- 2026-05-03 - Third",
        ].join("\n"),
      }),
      context,
    );

    expect(response.status).toBe(200);
    const update = vi.mocked(updateProject).mock.calls[0]?.[3];
    expect(update?.milestones?.map((item) => item.id)).toEqual([
      "milestone-2",
      "milestone-3",
    ]);
    expect(update?.evidence).toEqual([
      expect.objectContaining({
        id: "evidence-2",
        source: "b.txt",
        milestoneId: "milestone-2",
        createdAt: createdB,
      }),
      expect.not.objectContaining({
        id: "evidence-1",
        milestoneId: "milestone-1",
        createdAt: createdA,
      }),
    ]);
    expect(update?.evidence?.[1]).toMatchObject({
      id: "evidence-3",
      source: "c.txt",
    });
    expect(update?.evidence?.[1]).not.toHaveProperty("milestoneId");
    expect(update?.evidence?.[1]).not.toHaveProperty("createdAt");
  });
});
