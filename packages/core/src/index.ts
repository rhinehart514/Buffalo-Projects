import type { DensityReport } from "@buffalo/density";
import type { Profile, Project, Vouch } from "@buffalo/schema";

export interface ProjectRepository {
  listByBuilder(builderId: string): Promise<Project[]>;
  getBySlug(builderHandle: string, slug: string): Promise<Project | null>;
  save(project: Project): Promise<Project>;
}

export interface ProfileRepository {
  getByHandle(handle: string): Promise<Profile | null>;
  save(profile: Profile): Promise<Profile>;
}

export interface VouchRepository {
  listForProject(projectId: string): Promise<Vouch[]>;
}

export interface DensityService {
  score(project: Project): DensityReport;
}

export interface BuffaloServices {
  projects: ProjectRepository;
  profiles: ProfileRepository;
  vouches: VouchRepository;
  density: DensityService;
}
