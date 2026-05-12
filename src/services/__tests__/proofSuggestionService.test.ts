import { describe, expect, it, vi } from "vitest";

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
  buildProofSuggestionDraft,
  extractEvidenceUrls,
} from "../proofSuggestionService";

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
    expect(draft.title).toBe("Package proof for use");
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
});
