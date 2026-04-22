// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
// BUFFALO PROJECTS — PROJECT LIST STORE
// Client-side state for builder's projects subcollection
// ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

import { create } from "zustand";

import { getIdToken } from "@/lib/getIdToken";
import type { Project, ProjectPrivacy } from "@/types/accelerator";
import { logger } from "@/utils/logger";

interface ProjectListStore {
  projects: Project[];
  loading: boolean;
  error: string | null;

  fetchProjects: () => Promise<void>;
  createProject: (data: {
    title: string;
    description?: string;
    privacy?: ProjectPrivacy;
    projectUrl?: string;
    githubRepoUrl?: string;
  }) => Promise<Project | null>;
  updateProject: (projectId: string, data: Partial<Project>) => Promise<void>;
  deleteProject: (projectId: string) => Promise<void>;
  clearError: () => void;
}

export const useProjectListStore = create<ProjectListStore>()((set, get) => ({
  projects: [],
  loading: false,
  error: null,

  fetchProjects: async () => {
    set({ loading: true, error: null });
    try {
      const idToken = await getIdToken();
      if (!idToken) {
        set({ loading: false, error: "Not authenticated" });
        return;
      }

      const res = await fetch("/api/builder/projects", {
        headers: { Authorization: `Bearer ${idToken}` },
      });

      if (!res.ok) {
        set({ loading: false, error: "Failed to fetch projects" });
        return;
      }

      const data = (await res.json()) as { projects: Project[] };
      set({ projects: data.projects ?? [], loading: false });
    } catch (err) {
      logger.error("Failed to fetch projects:", err);
      set({ loading: false, error: "Failed to fetch projects" });
    }
  },

  createProject: async (data) => {
    set({ loading: true, error: null });
    try {
      const idToken = await getIdToken();
      if (!idToken) {
        set({ loading: false, error: "Not authenticated" });
        return null;
      }

      const res = await fetch("/api/builder/projects", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${idToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(data),
      });

      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as {
          error?: string;
        };
        set({
          loading: false,
          error: err.error ?? "Failed to create project",
        });
        return null;
      }

      const result = (await res.json()) as { project: Project };
      set((state) => ({
        projects: [...state.projects, result.project],
        loading: false,
      }));
      return result.project;
    } catch (err) {
      logger.error("Failed to create project:", err);
      set({ loading: false, error: "Failed to create project" });
      return null;
    }
  },

  updateProject: async (projectId, data) => {
    // Optimistic update
    const previousProjects = get().projects;
    set((state) => ({
      projects: state.projects.map((p) =>
        p.id === projectId ? { ...p, ...data } : p,
      ),
    }));

    try {
      const idToken = await getIdToken();
      if (!idToken) {
        set({ projects: previousProjects, error: "Not authenticated" });
        return;
      }

      const res = await fetch(`/api/builder/projects/${projectId}`, {
        method: "PUT",
        headers: {
          Authorization: `Bearer ${idToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(data),
      });

      if (!res.ok) {
        set({ projects: previousProjects, error: "Failed to update project" });
        return;
      }

      const result = (await res.json()) as { project: Project };
      set((state) => ({
        projects: state.projects.map((p) =>
          p.id === projectId ? result.project : p,
        ),
      }));
    } catch (err) {
      logger.error("Failed to update project:", err);
      set({ projects: previousProjects, error: "Failed to update project" });
    }
  },

  deleteProject: async (projectId) => {
    const previousProjects = get().projects;
    set((state) => ({
      projects: state.projects.filter((p) => p.id !== projectId),
    }));

    try {
      const idToken = await getIdToken();
      if (!idToken) {
        set({ projects: previousProjects, error: "Not authenticated" });
        return;
      }

      const res = await fetch(`/api/builder/projects/${projectId}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${idToken}` },
      });

      if (!res.ok) {
        set({ projects: previousProjects, error: "Failed to delete project" });
      }
    } catch (err) {
      logger.error("Failed to delete project:", err);
      set({ projects: previousProjects, error: "Failed to delete project" });
    }
  },

  clearError: () => set({ error: null }),
}));
