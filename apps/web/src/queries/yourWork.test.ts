import { describe, expect, it } from "vitest";

import { compileProjectWorkProjection } from "./yourWork";

import type { WorkEntry } from "@buffalo/schema";

const authorized = {
  project: {
    id: "project-1",
    ownerId: "owner-1",
    title: "Neighborhood tool",
    description: "A private Project",
    privacy: "private",
    order: 0,
    slug: null,
    projectUrl: "https://example.com/tool",
    githubRepoUrl: null,
    coverImageUrl: null,
    currentAsk: null,
    proofStatements: [],
    metricLabel: null,
    metricValue: null,
    lastActiveAt: new Date("2026-08-30T12:00:00.000Z"),
  },
  access: "owner",
  canEdit: true,
} as const;

const entry = {
  id: "entry-1",
  builderId: "owner-1",
  projectId: "project-1",
  source: "github_commit",
  title: "Shipped source import",
  visibility: "private",
  dateKey: "2026-08-30",
  occurredAt: new Date("2026-08-30T11:00:00.000Z"),
  createdAt: new Date("2026-08-30T11:01:00.000Z"),
} satisfies WorkEntry;

describe("Your Work projection", () => {
  it("compiles one immutable Project-scoped projection from an authorized module read", () => {
    const projection = compileProjectWorkProjection({
      authorized,
      entries: [
        {
          id: entry.id,
          projectId: entry.projectId ?? null,
          title: entry.title,
          source: entry.source,
          visibility: entry.visibility,
          occurredAt: entry.occurredAt,
          evidenceLinks: [],
          githubMessage: null,
        },
      ],
      siblingProjects: [authorized.project],
      generatedAt: "2026-08-31T12:00:00.000Z",
    });

    expect(projection.kind).toBe("your-work");
    expect(projection.scope).toEqual({
      kind: "project",
      projectId: "project-1",
      retention: "owner-controlled",
    });
    expect(projection.data.project).toEqual(
      expect.objectContaining({
        id: "project-1",
        title: "Neighborhood tool",
        access: "owner",
        canEdit: true,
      }),
    );
    expect(projection.data.entries).toEqual([
      expect.objectContaining({
        id: "entry-1",
        title: "Shipped source import",
      }),
    ]);
    expect(projection.evidence).toEqual([
      {
        sourceId: "project:project-1",
        observedAt: "2026-08-30T12:00:00.000Z",
      },
      {
        sourceId: "work-entry:github_commit",
        observedAt: "2026-08-30T11:00:00.000Z",
      },
    ]);
    expect(Object.isFrozen(projection.data.project)).toBe(true);
  });

  it("excludes entries from other Projects", () => {
    const projection = compileProjectWorkProjection({
      authorized,
      entries: [
        {
          id: "other-entry",
          projectId: "other",
          title: entry.title,
          source: entry.source,
          visibility: entry.visibility,
          occurredAt: entry.occurredAt,
          evidenceLinks: [],
          githubMessage: null,
        },
      ],
      siblingProjects: [authorized.project],
      generatedAt: "2026-08-31T12:00:00.000Z",
    });

    expect(projection.data.entries).toEqual([]);
  });
});
