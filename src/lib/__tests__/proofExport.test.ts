import { describe, expect, it } from "vitest";

import {
  projectProofFileName,
  projectProofMarkdown,
  projectReadmeSnippet,
} from "../proofExport";
import type { Project } from "@/types/accelerator";

function project(overrides: Partial<Project> = {}): Project {
  return {
    id: "project-1",
    builderId: "builder-1",
    title: "Signal Board",
    description:
      "Turns scattered project updates into dense project pages reviewers can scan.",
    privacy: "link",
    primarySkills: ["TypeScript"],
    ...overrides,
  } as Project;
}

describe("project page export", () => {
  it("generates project.md with claims, evidence, skills, and ask", () => {
    const markdown = projectProofMarkdown(
      project({
        githubRepoUrl: "https://github.com/acme/signal-board",
        projectUrl: "https://signal.example.com",
        evidenceBindings: {
          customUrls: [
            "https://docs.example.com/signal-board-notes",
            "https://signal.example.com",
          ],
        },
        proofStatements: ["Connects shipped work to reviewer-ready evidence."],
        currentAsk: "Review the demo and give feedback.",
      }),
      "https://buffalo.test/b/jordan/signal-board?token=abc",
    );

    expect(markdown).toContain("# Signal Board");
    expect(markdown).toContain(
      "- Connects shipped work to reviewer-ready evidence.",
    );
    expect(markdown).toContain(
      "- Repository: https://github.com/acme/signal-board",
    );
    expect(markdown).toContain(
      "- Supporting artifact: https://docs.example.com/signal-board-notes",
    );
    expect(markdown.match(/https:\/\/signal\.example\.com/g)).toHaveLength(1);
    expect(markdown).toContain(
      "- Buffalo project page: https://buffalo.test/b/jordan/signal-board?token=abc",
    );
    expect(markdown).toContain("- TypeScript");
    expect(markdown).toContain("Review the demo and give feedback.");
  });

  it("does not invent a public project link when href is unavailable", () => {
    const markdown = projectProofMarkdown(
      project({ privacy: "private", githubRepoUrl: undefined }),
      null,
    );

    expect(markdown).not.toContain("Buffalo project page:");
    expect(markdown).toContain(
      "- Add a demo, repo, screenshot, doc, or metric.",
    );
  });

  it("generates a compact README project snippet", () => {
    const snippet = projectReadmeSnippet(
      project({
        slug: "signal-board",
        projectUrl: "https://signal.example.com",
        evidenceBindings: {
          customUrls: ["https://figma.example.com/prototype"],
        },
      }),
      "https://buffalo.test/b/jordan/signal-board",
    );

    expect(snippet).toContain("## Project: Signal Board");
    expect(snippet).toContain("### What this shows");
    expect(snippet).toContain("- Live artifact: https://signal.example.com");
    expect(snippet).toContain(
      "- Supporting artifact: https://figma.example.com/prototype",
    );
    expect(snippet).toContain(
      "- Buffalo project page: https://buffalo.test/b/jordan/signal-board",
    );
  });

  it("creates a stable markdown filename", () => {
    expect(
      projectProofFileName(project({ title: "AI Workflow / Demo!" })),
    ).toBe("ai-workflow-demo.project.md");
  });
});
