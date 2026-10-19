import { describe, expect, it } from "vitest";

import { buildProofVisibilitySummary } from "@/services/proofVisibilityService";
import { resolveVisibleProjectIds } from "@/services/workEntryService";
import type { Builder, Project, Vouch, WorkEntry } from "@/types/domain";

const now = new Date("2026-05-12T12:00:00.000Z");

function builder(overrides: Partial<Builder> = {}): Builder {
  return {
    uid: "builder-1",
    name: "Alex Builder",
    handle: "alex",
    email: "alex@example.com",
    track: "builder",
    role: "builder",
    mode: "solo",
    tags: [],
    privacy: "public",
    createdAt: now,
    lastActiveAt: now,
    ...overrides,
  } as Builder;
}

function project(overrides: Partial<Project> = {}): Project {
  return {
    id: "project-1",
    builderId: "builder-1",
    title: "Proof app",
    description: "A proof app",
    privacy: "public",
    order: 0,
    createdAt: now,
    lastActiveAt: now,
    ...overrides,
  };
}

function entry(overrides: Partial<WorkEntry> = {}): WorkEntry {
  return {
    id: "entry-1",
    builderId: "builder-1",
    source: "manual",
    title: "Shipped v1",
    visibility: "public",
    dateKey: "2026-05-12",
    occurredAt: now,
    createdAt: now,
    ...overrides,
  };
}

function vouch(overrides: Partial<Vouch> = {}): Vouch {
  return {
    id: "vouch-1",
    builderId: "builder-1",
    token: "token",
    authorName: "Reviewer",
    authorRole: "Mentor",
    text: "I saw the work ship.",
    createdAt: now,
    completedAt: now,
    ...overrides,
  };
}

describe("buildProofVisibilitySummary", () => {
  it("summarizes only public-safe project signals", () => {
    const projects = [
      project(),
      project({ id: "private", privacy: "private" }),
    ];
    const summary = buildProofVisibilitySummary({
      builder: builder({ oneLiner: "Shipping useful tools" }),
      projects,
      workEntries: [
        entry(),
        entry({ id: "private", visibility: "private" }),
        entry({
          id: "members-only",
          projectId: "project-1",
          visibility: "project",
        }),
        entry({ id: "hidden-project-entry", projectId: "private" }),
      ],
      vouches: [
        vouch(),
        vouch({ id: "empty", text: null }),
        vouch({ id: "hidden-project-vouch", projectId: "private" }),
      ],
      visibleProjectIds: resolveVisibleProjectIds("builder-1", projects),
    });

    expect(summary).toMatchObject({
      handle: "alex",
      name: "Alex Builder",
      oneLiner: "Shipping useful tools",
      projectCount: 1,
      updateCount: 1,
      vouchCount: 1,
      readinessLabel: "Review-ready",
      featuredReason: "Has outside validation",
    });
  });

  it("keeps empty builders honest", () => {
    const summary = buildProofVisibilitySummary({
      builder: builder(),
      projects: [],
      workEntries: [],
      vouches: [],
      visibleProjectIds: resolveVisibleProjectIds("builder-1", []),
    });

    expect(summary.readinessLabel).toBe("Getting started");
    expect(summary.featuredReason).toBe("Add one project to become visible");
  });

  it("keeps link-only and owner-hidden projects out while allowing public unscoped work", () => {
    const publicProject = project({ id: "public-project" });
    const hiddenProject = project({ id: "hidden-project", privacy: "private" });
    const summary = buildProofVisibilitySummary({
      builder: builder({ lastActiveAt: new Date("2026-05-01T00:00:00Z") }),
      projects: [publicProject, hiddenProject],
      workEntries: [
        entry({ id: "unscoped", projectId: undefined }),
        entry({ id: "link-only", projectId: "link-only-project" }),
        entry({ id: "hidden", projectId: "hidden-project" }),
        entry({ id: "private", visibility: "private" }),
      ],
      vouches: [
        vouch({ id: "public-vouch", projectId: "public-project" }),
        vouch({ id: "link-vouch", projectId: "link-only-project" }),
        vouch({ id: "incomplete", completedAt: undefined }),
      ],
      visibleProjectIds: new Set(["public-project"]),
    });

    expect(summary).toMatchObject({
      projectCount: 1,
      updateCount: 1,
      vouchCount: 1,
      readinessLabel: "Review-ready",
      featuredReason: "Has outside validation",
    });
  });

  it("uses the latest valid activity and falls back through readiness states", () => {
    const visibleProject = project({
      id: "project-1",
      lastActiveAt: new Date("2026-05-15T00:00:00Z"),
    });
    const visible = new Set(["project-1"]);

    const projectStarted = buildProofVisibilitySummary({
      builder: builder({ lastActiveAt: new Date("invalid") }),
      projects: [visibleProject],
      workEntries: [],
      vouches: [],
      visibleProjectIds: visible,
    });
    expect(projectStarted.readinessLabel).toBe("Project started");
    expect(projectStarted.featuredReason).toBe(
      "One public project is inspectable",
    );
    expect(projectStarted.latestActivityAt).toEqual(
      new Date("2026-05-15T00:00:00Z"),
    );

    const inMotion = buildProofVisibilitySummary({
      builder: builder(),
      projects: [visibleProject],
      workEntries: [entry({ projectId: "project-1" })],
      vouches: [],
      visibleProjectIds: visible,
    });
    expect(inMotion.readinessLabel).toBe("In motion");
    expect(inMotion.featuredReason).toBe("Shows dated progress");
  });

  it("supports timestamp-like activity values without trusting malformed timestamps", () => {
    // SAFETY: this object intentionally models Firestore Timestamp's toDate contract.
    const timestamp = {
      toDate: () => new Date("2026-05-20T00:00:00Z"),
    } as Date;
    const summary = buildProofVisibilitySummary({
      builder: builder({ lastActiveAt: timestamp }),
      projects: [],
      workEntries: [entry({ occurredAt: "not-a-date" })],
      vouches: [],
      visibleProjectIds: new Set(),
    });

    expect(summary.latestActivityAt).toEqual(new Date("2026-05-20T00:00:00Z"));
  });
});
