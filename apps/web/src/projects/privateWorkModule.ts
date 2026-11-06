import {
  BUFFALO_MODULE_CONTRACT_VERSION,
  defineBuffaloModule,
  type BuffaloModuleManifest,
} from "@buffalo/module-contracts";

import { projectRelationship } from "./relationships";

import type { Project } from "@/domain/projectContract";

export type AuthorizedProjectAccess = "owner" | "co_owner" | "collaborator";

export interface AuthorizedProjectRead {
  readonly project: Project;
  readonly access: AuthorizedProjectAccess;
  readonly canEdit: boolean;
}

export interface AuthorizedProjectReadInput {
  readonly viewerId: string;
  readonly project: Project;
}

/**
 * Project access is rechecked at the application seam even though the API is
 * the enforcement boundary. This pure module read cannot grant access or
 * weaken the server-owned Project repository.
 */
export function readAuthorizedProject({
  viewerId,
  project,
}: AuthorizedProjectReadInput): AuthorizedProjectRead | null {
  const access = projectRelationship(project.builderId, project, viewerId);
  if (access) {
    return Object.freeze({
      project,
      access,
      canEdit: access !== "collaborator",
    });
  }
  return null;
}

/** Descriptor for the inherited private Project domain without moving storage. */
export const PRIVATE_PROJECTS_MODULE_MANIFEST = defineBuffaloModule({
  contractVersion: BUFFALO_MODULE_CONTRACT_VERSION,
  id: "projects",
  version: "1.0.0",
  description:
    "Owner-controlled Projects and their authorized private continuation reads.",
  records: [
    {
      id: "projects.project",
      version: "1.0.0",
      description:
        "A durable owner-controlled undertaking with explicit edit and read relationships.",
      stateClass: "private_project",
      canonicalOwner: "projects/repository#resolveReadableProject",
      schema: "domain/projectContract#Project",
    },
  ],
  sources: [],
  changes: [],
  capabilities: [
    {
      id: "projects.read-authorized",
      version: "1.0.0",
      description:
        "Project an already-authorized private Project read for its current viewer.",
      records: ["projects.project"],
      input: "projects/privateWorkModule#AuthorizedProjectReadInput",
      output: "projects/privateWorkModule#AuthorizedProjectRead",
      implementation: "projects/privateWorkModule#readAuthorizedProject",
      requiredPermissions: ["projects/repository#resolveReadableProject"],
    },
  ],
  renderers: [
    {
      id: "projects.project-work-renderer",
      version: "1.0.0",
      description:
        "Render one authorized Project as private owner-controlled Work.",
      records: ["projects.project"],
      surfaces: ["work"],
      states: ["first_use", "return"],
      renderer: "surfaces/projectWork#renderProjectWork",
    },
  ],
  policies: [
    {
      id: "projects.read-policy",
      version: "1.0.0",
      description:
        "Preserve Project Owner, co-owner, and collaborator read distinctions.",
      appliesTo: ["projects.project"],
      policy: "projects/repository#resolveReadableProject",
    },
  ],
  evaluations: [],
} as const satisfies BuffaloModuleManifest);
