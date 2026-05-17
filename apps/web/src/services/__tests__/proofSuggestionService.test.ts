import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("firebase-admin/firestore", () => ({
  FieldValue: {
    serverTimestamp: () => "SERVER_TIMESTAMP",
    delete: () => ({ _delete: true }),
  },
}));

vi.mock("@/services/firebaseAdmin", () => ({
  adminDb: {
    collection: vi.fn(),
  },
}));

vi.mock("@/services/projectService", () => ({
  getProject: vi.fn(),
  updateProject: vi.fn(),
}));

vi.mock("@/services/workEntryService", () => ({
  createManualWorkEntry: vi.fn(),
}));

import {
  approveProofSuggestion,
  buildProofSuggestionDraft,
  extractEvidenceUrls,
  updateProofSuggestion,
} from "../proofSuggestionService";
import { adminDb } from "@/services/firebaseAdmin";
import { getProject, updateProject } from "@/services/projectService";
import { createManualWorkEntry } from "@/services/workEntryService";

function suggestionDoc(data: Record<string, unknown>) {
  return {
    id: "suggestion-1",
    exists: true,
    data: () => data,
  };
}

function missingDoc() {
  return {
    id: "suggestion-1",
    exists: false,
    data: () => undefined,
  };
}

function installSuggestionDoc(mockDoc: {
  get?: ReturnType<typeof vi.fn>;
  update?: ReturnType<typeof vi.fn>;
}) {
  const update = mockDoc.update ?? vi.fn().mockResolvedValue(undefined);
  const get = mockDoc.get ?? vi.fn().mockResolvedValue(missingDoc());
  const doc = vi.fn().mockReturnValue({ get, update });
  const collection = vi.fn().mockImplementation((name: string) => {
    if (name === "proofSuggestions") {
      return { doc };
    }
    return {};
  });
  vi.mocked(adminDb.collection).mockReturnValue({
    doc: vi.fn().mockReturnValue({ collection }),
  } as any);
  return { doc, get, update };
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("proofSuggestionService draft extraction", () => {
  it("extracts URL evidence and attaches to a matching project", () => {
    const draft = buildProofSuggestionDraft({
      input:
        "I shipped auth and deployed https://github.com/rhine/buffalo today.",
      projects: [
        {
          id: "project-1",
          builderId: "builder-1",
          title: "Buffalo",
          description: "",
          privacy: "private",
          githubRepoUrl: "https://github.com/rhine/buffalo",
          order: 0,
          createdAt: new Date(),
          lastActiveAt: new Date(),
        },
      ],
    });

    expect(draft.kind).toBe("evidence");
    expect(draft.projectId).toBe("project-1");
    expect(draft.evidenceUrls).toEqual(["https://github.com/rhine/buffalo"]);
    expect(draft.skills).toContain("GitHub");
    expect(draft.confidence).toBe("high");
  });

  it("treats Use mode as a packaging request", () => {
    const draft = buildProofSuggestionDraft({
      input: "Package my strongest project for an internship email.",
      mode: "use",
      projects: [],
    });

    expect(draft.kind).toBe("use");
    expect(draft.title).toBe("Package project for use");
  });

  it("deduplicates extracted URLs", () => {
    expect(
      extractEvidenceUrls("See https://x.test and https://x.test"),
    ).toEqual(["https://x.test"]);
  });

  it("strips sentence punctuation from extracted URL evidence", () => {
    expect(
      extractEvidenceUrls(
        "Demo is live at https://example.com/demo. Repo: https://github.com/rhine/buffalo,",
      ),
    ).toEqual(["https://example.com/demo", "https://github.com/rhine/buffalo"]);
  });

  it("sanitizes edited evidence URLs before saving a suggestion", async () => {
    const update = vi.fn().mockResolvedValue(undefined);
    const get = vi.fn().mockResolvedValue(
      suggestionDoc({
        title: "Proof suggestion",
        claim: "Shipped the proof flow",
        evidenceUrls: ["https://clean.example.com"],
        skills: [],
        status: "pending",
      }),
    );
    installSuggestionDoc({ get, update });

    await updateProofSuggestion("builder-1", "suggestion-1", {
      evidenceUrls: [
        "not proof",
        " https://docs.example.com/proof ",
        "ftp://private.example.com/file",
        "https://docs.example.com/proof",
      ],
    });

    expect(update).toHaveBeenCalledWith({
      evidenceUrls: ["https://docs.example.com/proof"],
    });
  });

  it("approves suggestions into project claims, skills, and sanitized supporting evidence", async () => {
    const update = vi.fn().mockResolvedValue(undefined);
    const get = vi
      .fn()
      .mockResolvedValueOnce(
        suggestionDoc({
          projectId: "project-1",
          kind: "evidence",
          title: "Demo review",
          claim: "The prototype was reviewed by a mentor.",
          evidenceUrls: [
            "https://figma.example.com/prototype",
            "not proof",
            "https://docs.example.com/existing",
          ],
          skills: ["Product design", "Mentorship"],
          status: "pending",
          confidence: "high",
          provenance: "Now input with source URL",
        }),
      )
      .mockResolvedValueOnce(
        suggestionDoc({
          projectId: "project-1",
          kind: "evidence",
          title: "Demo review",
          claim: "The prototype was reviewed by a mentor.",
          evidenceUrls: ["https://figma.example.com/prototype"],
          skills: ["Product design", "Mentorship"],
          status: "approved",
          confidence: "high",
          provenance: "Now input with source URL",
          approvedWorkEntryId: "entry-1",
        }),
      );
    installSuggestionDoc({ get, update });
    vi.mocked(createManualWorkEntry).mockResolvedValue({
      id: "entry-1",
      builderId: "builder-1",
      source: "manual",
      title: "Demo review",
      visibility: "public",
      dateKey: "2026-05-16",
      occurredAt: new Date("2026-05-16T12:00:00.000Z"),
      createdAt: new Date("2026-05-16T12:00:00.000Z"),
    } as any);
    vi.mocked(getProject).mockResolvedValue({
      id: "project-1",
      builderId: "builder-1",
      title: "Signal Board",
      description: "",
      privacy: "link",
      proofStatements: ["Existing claim"],
      primarySkills: ["TypeScript"],
      evidenceBindings: {
        customUrls: ["https://docs.example.com/existing"],
      },
      order: 0,
      createdAt: new Date(),
      lastActiveAt: new Date(),
    } as any);

    const result = await approveProofSuggestion("builder-1", "suggestion-1");

    expect(result.entryId).toBe("entry-1");
    expect(createManualWorkEntry).toHaveBeenCalledWith(
      "builder-1",
      expect.objectContaining({
        title: "Demo review",
        projectId: "project-1",
        annotation: expect.stringContaining(
          "https://figma.example.com/prototype",
        ),
      }),
    );
    expect(createManualWorkEntry).toHaveBeenCalledWith(
      "builder-1",
      expect.objectContaining({
        annotation: expect.not.stringContaining("not proof"),
      }),
    );
    expect(updateProject).toHaveBeenCalledWith(
      "builder-1",
      "project-1",
      expect.objectContaining({
        proofStatements: [
          "Existing claim",
          "The prototype was reviewed by a mentor.",
        ],
        primarySkills: ["TypeScript", "Product design", "Mentorship"],
        evidenceBindings: {
          customUrls: [
            "https://docs.example.com/existing",
            "https://figma.example.com/prototype",
          ],
        },
      }),
    );
    expect(update).toHaveBeenCalledWith(
      expect.objectContaining({
        status: "approved",
        approvedWorkEntryId: "entry-1",
        reviewedAt: "SERVER_TIMESTAMP",
      }),
    );
  });
});
