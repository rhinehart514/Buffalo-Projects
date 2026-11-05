import { describe, expect, it } from "vitest";

import {
  PRIVATE_PROJECTS_MODULE_MANIFEST,
  readAuthorizedProject,
} from "./privateWorkModule";

import type { Project } from "@/domain/projectContract";

const PROJECT = {
  id: "project-1",
  builderId: "owner-1",
  title: "Neighborhood tool",
  description: "A private Project",
  privacy: "private",
  order: 0,
  createdAt: new Date("2026-08-01T12:00:00.000Z"),
  lastActiveAt: new Date("2026-08-30T12:00:00.000Z"),
} satisfies Project;

describe("private Projects module", () => {
  it("publishes the private Project record, authorized read, and Work renderer contracts", () => {
    expect(PRIVATE_PROJECTS_MODULE_MANIFEST.records).toEqual([
      expect.objectContaining({
        id: "projects.project",
        stateClass: "private_project",
      }),
    ]);
    expect(PRIVATE_PROJECTS_MODULE_MANIFEST.capabilities).toEqual([
      expect.objectContaining({ id: "projects.read-authorized" }),
    ]);
    expect(PRIVATE_PROJECTS_MODULE_MANIFEST.renderers).toEqual([
      expect.objectContaining({
        id: "projects.project-work-renderer",
        surfaces: ["work"],
      }),
    ]);
  });

  it("derives access from explicit Project ownership and collaboration", () => {
    expect(
      readAuthorizedProject({ viewerId: "owner-1", project: PROJECT }),
    ).toEqual(expect.objectContaining({ access: "owner", canEdit: true }));
    expect(
      readAuthorizedProject({
        viewerId: "co-owner-1",
        project: { ...PROJECT, coOwnerIds: ["co-owner-1"] },
      }),
    ).toEqual(expect.objectContaining({ access: "co_owner", canEdit: true }));
    expect(
      readAuthorizedProject({
        viewerId: "collaborator-1",
        project: { ...PROJECT, collaboratorIds: ["collaborator-1"] },
      }),
    ).toEqual(
      expect.objectContaining({ access: "collaborator", canEdit: false }),
    );
  });

  it("fails closed when the viewer has no explicit Project relationship", () => {
    expect(
      readAuthorizedProject({ viewerId: "stranger", project: PROJECT }),
    ).toBeNull();
  });
  it("does not grant access from an old collaborator display row alone", () => {
    expect(
      readAuthorizedProject({
        viewerId: "legacy",
        project: {
          ...PROJECT,
          collaborators: [
            {
              builderId: "legacy",
              role: "developer",
              joinedAt: new Date(),
              invitedBy: "owner-1",
            },
          ],
        },
      }),
    ).toBeNull();
  });
});
