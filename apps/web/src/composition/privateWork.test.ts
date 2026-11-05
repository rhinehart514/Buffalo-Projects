import { describe, expect, it } from "vitest";

import {
  compilePrivateProjectWork,
  composePrivateWorkIndex,
  privateWorkCompositionIssues,
} from "./privateWork";

import type { Project } from "@/domain/projectContract";
import type { WorkEntry } from "@buffalo/schema";

const project = {
  id: "project-1",
  builderId: "owner-1",
  title: "Neighborhood tool",
  description: "A private Project",
  privacy: "private",
  order: 0,
  createdAt: new Date("2026-08-01T12:00:00.000Z"),
  lastActiveAt: new Date("2026-08-30T12:00:00.000Z"),
} satisfies Project;

const entry = {
  id: "entry-1",
  builderId: "owner-1",
  projectId: "project-1",
  source: "manual",
  title: "Tested the first flow",
  visibility: "private",
  dateKey: "2026-08-30",
  occurredAt: new Date("2026-08-30T11:00:00.000Z"),
  createdAt: new Date("2026-08-30T11:01:00.000Z"),
} satisfies WorkEntry;

describe("private Work application composition", () => {
  it("resolves every manifest reference through static registrations", () => {
    expect(privateWorkCompositionIssues()).toEqual([]);
  });

  it("compiles the authorized module read through a Project projection into an authored Work view", () => {
    const result = compilePrivateProjectWork({
      viewerId: "owner-1",
      project,
      projects: [project],
      entries: [entry],
      generatedAt: "2026-08-31T12:00:00.000Z",
    });

    expect(result).toEqual(
      expect.objectContaining({
        ok: true,
        view: expect.objectContaining({
          kind: "project-work",
          project: expect.objectContaining({ id: "project-1" }),
          entries: [expect.objectContaining({ id: "entry-1" })],
        }),
      }),
    );
    if (result.ok) {
      expect(result.surface.surface).toBe("work");
      expect(result.projection.kind).toBe("your-work");
    }
  });

  it("returns an authored empty index without inventing an account-wide Project projection", () => {
    expect(
      composePrivateWorkIndex({
        viewerId: "owner-1",
        projects: [],
        entries: [],
        generatedAt: "2026-08-31T12:00:00.000Z",
      }),
    ).toEqual({ kind: "empty", projects: [] });
  });

  it("fails closed for a Project outside the viewer's authorized composition", () => {
    expect(
      compilePrivateProjectWork({
        viewerId: "stranger",
        project,
        projects: [project],
        entries: [entry],
        generatedAt: "2026-08-31T12:00:00.000Z",
      }),
    ).toEqual(
      expect.objectContaining({ ok: false, code: "missing_permission" }),
    );
  });
});
