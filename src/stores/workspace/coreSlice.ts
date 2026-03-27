import type { StateCreator } from "zustand";

import { isFirebaseConfigured } from "../../services/firebase";
import { authService } from "../../services/firebaseAuth";
import { firebaseDatabase } from "../../services/firebaseDatabase";
import { groupService } from "../../services/groupService";
import { localWorkspaceService } from "../../services/localWorkspaceService";
import type { Workspace } from "../../types";
import { logger } from "../../utils/logger";
import { createSlug, withRandomSuffix } from "../../utils/slugGenerator";

import type { CoreSlice, WorkspaceStore } from "./types";

export const createCoreSlice: StateCreator<
  WorkspaceStore,
  [],
  [],
  CoreSlice
> = (set, get) => {
  const generateLocalSlug = (workspace: Workspace): string => {
    const otherSlugs = new Set(
      get()
        .workspaces.filter(
          (entry) => entry.code !== workspace.code && entry.slug,
        )
        .map((entry) => entry.slug as string),
    );

    if (workspace.slug && !otherSlugs.has(workspace.slug)) {
      return workspace.slug;
    }

    const base = createSlug(workspace.projectName) || "project";
    if (!otherSlugs.has(base)) {
      return base;
    }

    for (let attempt = 0; attempt < 10; attempt++) {
      const candidate = withRandomSuffix(base);
      if (!otherSlugs.has(candidate)) {
        return candidate;
      }
    }

    return `${base}-${Date.now().toString(36)}`.slice(0, 48);
  };

  return {
    currentWorkspace: null,
    workspaces: [],
    loading: false,
    error: null,

    loadWorkspace: async (code: string) => {
      set({ loading: true, error: null });
      try {
        let workspace: Workspace | null = null;

        if (code === "new") {
          set({ currentWorkspace: null, loading: false, error: null });
          return;
        }

        if (isFirebaseConfigured) {
          workspace = await firebaseDatabase.getWorkspace(code);
          if (workspace) {
            localWorkspaceService.saveWorkspace(workspace, {
              markForSync: false,
            });
          }
        }

        if (!workspace) {
          workspace = localWorkspaceService.getWorkspace(code);
        }

        if (workspace) {
          set({ currentWorkspace: workspace, loading: false });
          return;
        }

        set({ error: "Workspace not found", loading: false });
      } catch (error) {
        logger.error("Failed to load workspace", error);
        const fallback = localWorkspaceService.getWorkspace(code);
        if (fallback) {
          set({ currentWorkspace: fallback, loading: false });
        } else {
          set({ error: "Failed to load workspace", loading: false });
        }
      }
    },

    loadWorkspaces: async () => {
      set({ loading: true, error: null });
      try {
        let workspaces: Workspace[] = [];
        const canUseFirebase =
          isFirebaseConfigured && authService.isAuthenticated();

        if (canUseFirebase) {
          workspaces = await firebaseDatabase.getUserWorkspaces();
          workspaces.forEach((workspace) => {
            localWorkspaceService.saveWorkspace(workspace, {
              markForSync: false,
            });
          });
        } else {
          workspaces = localWorkspaceService.getWorkspaces();
        }

        set({ workspaces, loading: false });
      } catch (error) {
        logger.error("Failed to load workspaces", error);
        const fallback = localWorkspaceService.getWorkspaces();
        if (fallback.length > 0) {
          set({ workspaces: fallback, loading: false });
        } else {
          set({ error: "Failed to load workspaces", loading: false });
        }
      }
    },

    createWorkspace: async (data) => {
      set({ loading: true, error: null });
      try {
        const canUseFirebase =
          isFirebaseConfigured && authService.isAuthenticated();
        let workspace: Workspace;

        if (canUseFirebase) {
          workspace = await firebaseDatabase.createWorkspace(data);
          localWorkspaceService.saveWorkspace(workspace, {
            markForSync: false,
          });
        } else {
          workspace = localWorkspaceService.createWorkspace(data);
        }

        set({
          currentWorkspace: workspace,
          workspaces: [workspace, ...get().workspaces],
          loading: false,
        });
        return workspace;
      } catch (error) {
        logger.error("Failed to create workspace", error);
        try {
          const workspace = localWorkspaceService.createWorkspace(data);
          set({
            currentWorkspace: workspace,
            workspaces: [workspace, ...get().workspaces],
            loading: false,
            error: "Network issue detected. Workspace saved locally.",
          });
          return workspace;
        } catch (fallbackError) {
          set({ error: "Failed to create workspace", loading: false });
          throw fallbackError;
        }
      }
    },

    updateWorkspace: (updates) => {
      const { currentWorkspace } = get();
      if (!currentWorkspace) {
        return;
      }

      const updated = {
        ...currentWorkspace,
        ...updates,
        lastModified: new Date().toISOString(),
      };
      set((state) => ({
        currentWorkspace: updated,
        workspaces: state.workspaces.map((workspace) =>
          workspace.code === updated.code
            ? { ...workspace, ...updates, lastModified: updated.lastModified }
            : workspace,
        ),
      }));
    },

    saveWorkspace: async () => {
      const { currentWorkspace } = get();
      if (!currentWorkspace) {
        return;
      }

      set({ loading: true });
      try {
        const canUseFirebase =
          isFirebaseConfigured && authService.isAuthenticated();
        if (canUseFirebase) {
          await firebaseDatabase.saveWorkspace(currentWorkspace);
          localWorkspaceService.saveWorkspace(currentWorkspace, {
            markForSync: false,
          });
        } else {
          localWorkspaceService.saveWorkspace(currentWorkspace);
        }
        set({ loading: false });
      } catch (error) {
        logger.error("Failed to save workspace", error);
        localWorkspaceService.saveWorkspace(currentWorkspace);
        set({
          error: "Network issue. Workspace saved locally.",
          loading: false,
        });
      }
    },

    deleteWorkspace: async (workspaceCode) => {
      set({ loading: true, error: null });
      try {
        const canUseFirebase =
          isFirebaseConfigured && authService.isAuthenticated();

        if (canUseFirebase) {
          await firebaseDatabase.deleteWorkspace(workspaceCode);
        }

        localWorkspaceService.deleteWorkspace(workspaceCode);

        set((state) => ({
          currentWorkspace:
            state.currentWorkspace?.code === workspaceCode
              ? null
              : state.currentWorkspace,
          workspaces: state.workspaces.filter(
            (workspace) => workspace.code !== workspaceCode,
          ),
          loading: false,
        }));
      } catch (error) {
        logger.error("Failed to delete workspace", error);
        set({ loading: false, error: "Failed to delete workspace" });
        throw error;
      }
    },

    publishWorkspace: async (workspaceCode) => {
      set({ loading: true, error: null });
      try {
        const canUseFirebase =
          isFirebaseConfigured && authService.isAuthenticated();
        let updatedWorkspace: Workspace;

        if (canUseFirebase) {
          updatedWorkspace =
            await firebaseDatabase.publishWorkspace(workspaceCode);
          localWorkspaceService.saveWorkspace(updatedWorkspace, {
            markForSync: false,
          });
        } else {
          const { currentWorkspace, workspaces } = get();
          const target =
            currentWorkspace?.code === workspaceCode
              ? currentWorkspace
              : workspaces.find(
                  (workspace) => workspace.code === workspaceCode,
                );

          if (!target) {
            throw new Error("Workspace not found");
          }

          const now = new Date().toISOString();
          const slug = generateLocalSlug(target);
          updatedWorkspace = {
            ...target,
            slug,
            isPublic: true,
            publishedAt: Date.now(),
            lastModified: now,
          };
          localWorkspaceService.saveWorkspace(updatedWorkspace);
        }

        set((state) => ({
          currentWorkspace:
            state.currentWorkspace?.code === workspaceCode
              ? updatedWorkspace
              : state.currentWorkspace,
          workspaces: state.workspaces.map((workspace) =>
            workspace.code === workspaceCode ? updatedWorkspace : workspace,
          ),
          loading: false,
        }));

        return updatedWorkspace;
      } catch (error) {
        logger.error("Failed to publish workspace", error);
        set({ loading: false, error: "Failed to publish workspace" });
        throw error;
      }
    },

    unpublishWorkspace: async (workspaceCode) => {
      set({ loading: true, error: null });
      try {
        const canUseFirebase =
          isFirebaseConfigured && authService.isAuthenticated();
        let updatedWorkspace: Workspace;

        if (canUseFirebase) {
          updatedWorkspace =
            await firebaseDatabase.unpublishWorkspace(workspaceCode);
          localWorkspaceService.saveWorkspace(updatedWorkspace, {
            markForSync: false,
          });
        } else {
          const { currentWorkspace, workspaces } = get();
          const target =
            currentWorkspace?.code === workspaceCode
              ? currentWorkspace
              : workspaces.find(
                  (workspace) => workspace.code === workspaceCode,
                );

          if (!target) {
            throw new Error("Workspace not found");
          }

          const now = new Date().toISOString();
          updatedWorkspace = {
            ...target,
            isPublic: false,
            publishedAt: undefined,
            lastModified: now,
          };
          localWorkspaceService.saveWorkspace(updatedWorkspace);
        }

        set((state) => ({
          currentWorkspace:
            state.currentWorkspace?.code === workspaceCode
              ? updatedWorkspace
              : state.currentWorkspace,
          workspaces: state.workspaces.map((workspace) =>
            workspace.code === workspaceCode ? updatedWorkspace : workspace,
          ),
          loading: false,
        }));

        return updatedWorkspace;
      } catch (error) {
        logger.error("Failed to unpublish workspace", error);
        set({ loading: false, error: "Failed to unpublish workspace" });
        throw error;
      }
    },

    setWorkspace: (workspace) => set({ currentWorkspace: workspace }),
    clearWorkspace: () => set({ currentWorkspace: null, error: null }),
    clearError: () => set({ error: null }),

    assignClassCode: (workspaceCode, classCode) => {
      const { currentWorkspace, workspaces } = get();
      const timestamp = new Date().toISOString();

      const updatedWorkspaces = workspaces.map((workspace) => {
        if (workspace.code !== workspaceCode) {
          return workspace;
        }
        return {
          ...workspace,
          ...(classCode ? { classCode } : {}),
          lastModified: timestamp,
        };
      });

      let updatedCurrentWorkspace = currentWorkspace;

      if (currentWorkspace?.code === workspaceCode) {
        updatedCurrentWorkspace = {
          ...currentWorkspace,
          ...(classCode ? { classCode } : {}),
          lastModified: timestamp,
        };
      }

      if (updatedCurrentWorkspace) {
        localWorkspaceService.saveWorkspace(updatedCurrentWorkspace);
      } else {
        const workspaceToPersist = updatedWorkspaces.find(
          (workspace) => workspace.code === workspaceCode,
        );
        if (workspaceToPersist) {
          localWorkspaceService.saveWorkspace(workspaceToPersist);
        }
      }

      set({
        currentWorkspace: updatedCurrentWorkspace ?? currentWorkspace,
        workspaces: updatedWorkspaces,
      });
    },

    joinGroupCode: async (groupCode: string) => {
      const { currentWorkspace } = get();
      if (!currentWorkspace) {
        throw new Error("No workspace to join group");
      }

      set({ loading: true, error: null });
      try {
        const timestamp = new Date().toISOString();

        const updatedWorkspace: Workspace = {
          ...currentWorkspace,
          classCode: groupCode,
          isPublic: false, // Group projects stay private
          isEncrypted: false,
          encryptionKeyHint: undefined,
          lastModified: timestamp,
        };

        const canUseFirebase =
          isFirebaseConfigured && authService.isAuthenticated();

        if (canUseFirebase) {
          await firebaseDatabase.saveWorkspace(updatedWorkspace);
          localWorkspaceService.saveWorkspace(updatedWorkspace, {
            markForSync: false,
          });
        } else {
          localWorkspaceService.saveWorkspace(updatedWorkspace);
        }

        get().setEncryptionKey(null);

        const currentUser = authService.getCurrentUser();
        if (currentUser?.uid) {
          await groupService.joinGroup(groupCode, {
            workspaceCode: currentWorkspace.code,
            projectName: currentWorkspace.projectName,
            joinedAt: timestamp,
            lastActivity: timestamp,
            status: "active",
          });
        }

        set((state) => ({
          currentWorkspace: updatedWorkspace,
          workspaces: state.workspaces.map((ws) =>
            ws.code === currentWorkspace.code ? updatedWorkspace : ws,
          ),
          loading: false,
        }));
      } catch (error) {
        logger.error("Failed to join group", error);
        set({ error: "Failed to join group", loading: false });
        throw error;
      }
    },

    leaveGroupCode: async () => {
      const { currentWorkspace } = get();
      if (!currentWorkspace) {
        throw new Error("No workspace to leave group");
      }

      const groupCode = currentWorkspace.classCode;
      if (!groupCode) {
        return; // Not in a group
      }

      set({ loading: true, error: null });
      try {
        const timestamp = new Date().toISOString();

        const updatedWorkspace: Workspace = {
          ...currentWorkspace,
          classCode: undefined,
          lastModified: timestamp,
        };

        const canUseFirebase =
          isFirebaseConfigured && authService.isAuthenticated();

        if (canUseFirebase) {
          await firebaseDatabase.saveWorkspace(updatedWorkspace);
          localWorkspaceService.saveWorkspace(updatedWorkspace, {
            markForSync: false,
          });
        } else {
          localWorkspaceService.saveWorkspace(updatedWorkspace);
        }

        await groupService.leaveGroup(groupCode, currentWorkspace.code);

        set((state) => ({
          currentWorkspace: updatedWorkspace,
          workspaces: state.workspaces.map((ws) =>
            ws.code === currentWorkspace.code ? updatedWorkspace : ws,
          ),
          loading: false,
        }));
      } catch (error) {
        logger.error("Failed to leave group", error);
        set({ error: "Failed to leave group", loading: false });
        throw error;
      }
    },
  };
};
