import type { ProjectRepository } from "@buffalo/core";
import type { Project } from "@buffalo/schema";

export interface FirebaseAdapterOptions {
  projectId: string;
  useEmulators?: boolean;
}

export function createFirebaseProjectRepository(
  _options: FirebaseAdapterOptions,
): ProjectRepository {
  return {
    async listByBuilder(_builderId: string): Promise<Project[]> {
      throw new Error("Firebase project repository is not wired yet.");
    },
    async getBySlug(_builderHandle: string, _slug: string): Promise<Project | null> {
      throw new Error("Firebase project repository is not wired yet.");
    },
    async save(_project: Project): Promise<Project> {
      throw new Error("Firebase project repository is not wired yet.");
    },
  };
}
