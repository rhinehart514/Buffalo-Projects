import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/auth", () => ({
  verifyAuth: vi.fn(),
}));

vi.mock("@/lib/rateLimit", () => ({
  enforce: vi.fn(),
}));

vi.mock("@/services/evidenceStorageService", () => ({
  detectMimeFromMagicBytes: vi.fn(),
  uploadEvidence: vi.fn(),
}));

vi.mock("@/services/metricService", () => ({
  writeMetric: vi.fn(),
}));

vi.mock("@/services/projectService", () => ({
  getProject: vi.fn(),
  updateProject: vi.fn(),
}));

vi.mock("@/services/queue", () => ({
  enqueue: vi.fn(),
}));

vi.mock("@/services/workEntryService", () => ({
  createWorkEntryIdempotent: vi.fn(),
}));

vi.mock("@/utils/logger", () => ({
  logger: {
    error: vi.fn(),
  },
}));

import { POST } from "../route";
import { verifyAuth } from "@/lib/auth";
import {
  detectMimeFromMagicBytes,
  uploadEvidence,
} from "@/services/evidenceStorageService";
import { getProject, updateProject } from "@/services/projectService";
import { enqueue } from "@/services/queue";
import { createWorkEntryIdempotent } from "@/services/workEntryService";

function makeRequest(form: FormData) {
  return {
    formData: vi.fn().mockResolvedValue(form),
  } as unknown as Request;
}

function baseForm() {
  const form = new FormData();
  form.set("title", "Interview feedback received");
  form.set("description", "A mentor reviewed the prototype and left notes.");
  form.set("projectId", "project-1");
  return form;
}

describe("POST /api/evidence/manual", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(verifyAuth).mockResolvedValue({
      uid: "builder-1",
      email: "jordan@example.com",
    } as any);
    vi.mocked(createWorkEntryIdempotent).mockResolvedValue({
      id: "entry-1",
      created: true,
    });
    vi.mocked(getProject).mockResolvedValue({
      id: "project-1",
      builderId: "builder-1",
      title: "Signal Board",
      description: "A project page workspace.",
      privacy: "link",
      evidenceBindings: {
        customUrls: ["https://docs.example.com/existing-notes"],
      },
    } as any);
  });

  it("attaches manual supporting URLs to the linked project page", async () => {
    const form = baseForm();
    form.set(
      "evidenceUrls",
      JSON.stringify([
        "https://figma.example.com/prototype",
        "https://docs.example.com/existing-notes",
        "  https://loom.example.com/demo  ",
      ]),
    );

    const res = await POST(makeRequest(form));
    const data = (await res.json()) as { workEntry?: { id: string } };

    expect(res.status).toBe(201);
    expect(data.workEntry).toEqual({ id: "entry-1" });
    expect(createWorkEntryIdempotent).toHaveBeenCalledWith(
      "builder-1",
      expect.stringMatching(/^manual_/),
      expect.objectContaining({
        source: "manual",
        projectId: "project-1",
        title: "Interview feedback received",
        annotation: "A mentor reviewed the prototype and left notes.",
      }),
    );
    expect(updateProject).toHaveBeenCalledWith(
      "builder-1",
      "project-1",
      expect.objectContaining({
        evidenceBindings: {
          customUrls: [
            "https://docs.example.com/existing-notes",
            "https://figma.example.com/prototype",
            "https://loom.example.com/demo",
          ],
        },
      }),
    );
    expect(enqueue).toHaveBeenCalledWith(
      "agent.coach.draft",
      expect.objectContaining({
        builderId: "builder-1",
        workEntryId: "entry-1",
        evidenceLinks: [
          "https://figma.example.com/prototype",
          "https://docs.example.com/existing-notes",
          "https://loom.example.com/demo",
        ],
      }),
    );
  });

  it("uses the first uploaded photo as visual proof and keeps additional photos as supporting links", async () => {
    const form = baseForm();
    const coverPhoto = new File(
      [new Uint8Array([137, 80, 78, 71])],
      "cover.png",
      {
        type: "image/png",
      },
    );
    const detailPhoto = new File(
      [new Uint8Array([137, 80, 78, 71])],
      "detail.png",
      {
        type: "image/png",
      },
    );
    Object.defineProperty(coverPhoto, "arrayBuffer", {
      value: vi
        .fn()
        .mockResolvedValue(new Uint8Array([137, 80, 78, 71]).buffer),
    });
    Object.defineProperty(detailPhoto, "arrayBuffer", {
      value: vi
        .fn()
        .mockResolvedValue(new Uint8Array([137, 80, 78, 71]).buffer),
    });
    form.append("photos", coverPhoto);
    form.append("photos", detailPhoto);
    vi.mocked(detectMimeFromMagicBytes).mockReturnValue("image/png");
    vi.mocked(uploadEvidence)
      .mockResolvedValueOnce({ publicUrl: "https://cdn.example.com/cover.png" })
      .mockResolvedValueOnce({
        publicUrl: "https://cdn.example.com/detail.png",
      });

    const res = await POST(makeRequest(form));

    expect(res.status).toBe(201);
    expect(updateProject).toHaveBeenCalledWith(
      "builder-1",
      "project-1",
      expect.objectContaining({
        coverImageUrl: "https://cdn.example.com/cover.png",
        evidenceBindings: {
          customUrls: [
            "https://docs.example.com/existing-notes",
            "https://cdn.example.com/detail.png",
          ],
        },
      }),
    );
  });
});
