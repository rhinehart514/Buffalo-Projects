/**
 * Workspace Store - Minimal state management for workspaces
 */
import { create } from 'zustand';
import { persist } from 'zustand/middleware';

import { PivotDetectionService } from '../domain/services/PivotDetectionService';
import { VersionService } from '../domain/services/VersionService';
import { isFirebaseConfigured } from '../services/firebase';
import { authService } from '../services/firebaseAuth';
import { firebaseDatabase } from '../services/firebaseDatabase';
import { localWorkspaceService } from '../services/localWorkspaceService';
import type { Workspace } from '../types';
import { logger } from '../utils/logger';

interface WorkspaceStore {
  currentWorkspace: Workspace | null;
  workspaces: Workspace[];
  loading: boolean;
  error: string | null;

  // Actions
  loadWorkspace: (code: string) => Promise<void>;
  loadWorkspaces: () => Promise<void>;
  createWorkspace: (data: { projectName: string; description?: string; category?: string; classCode?: string }) => Promise<Workspace>;
  updateWorkspace: (updates: Partial<Workspace>) => void;
  saveWorkspace: () => Promise<void>;
  saveAndCreateSnapshot: () => Promise<void>;
  setWorkspace: (workspace: Workspace | null) => void;
  clearWorkspace: () => void;
  clearError: () => void;
  assignClassCode: (workspaceCode: string, classCode?: string | null) => void;
}

// Initialize domain services
const versionService = new VersionService();
const pivotService = new PivotDetectionService();

export const useWorkspaceStore = create<WorkspaceStore>()(
  persist(
    (set, get) => ({
      currentWorkspace: null,
      workspaces: [],
      loading: false,
      error: null,

      loadWorkspace: async (code: string) => {
        set({ loading: true, error: null });
        try {
          let workspace: Workspace | null = null;

          if (isFirebaseConfigured) {
            workspace = await firebaseDatabase.getWorkspace(code);
            if (workspace) {
              localWorkspaceService.saveWorkspace(workspace, { markForSync: false });
            }
          }

          if (!workspace) {
            workspace = localWorkspaceService.getWorkspace(code);
          }

          if (workspace) {
            set({ currentWorkspace: workspace, loading: false });
            return;
          }

          set({ error: 'Workspace not found', loading: false });
        } catch (error) {
          logger.error('Failed to load workspace', error);
          const fallback = localWorkspaceService.getWorkspace(code);
          if (fallback) {
            set({ currentWorkspace: fallback, loading: false });
          } else {
            set({ error: 'Failed to load workspace', loading: false });
          }
        }
      },

      loadWorkspaces: async () => {
        set({ loading: true, error: null });
        try {
          let workspaces: Workspace[] = [];
          const canUseFirebase = isFirebaseConfigured && authService.isAuthenticated();

          if (canUseFirebase) {
            workspaces = await firebaseDatabase.getUserWorkspaces();
            workspaces.forEach(workspace => {
              localWorkspaceService.saveWorkspace(workspace, { markForSync: false });
            });
          } else {
            workspaces = localWorkspaceService.getWorkspaces();
          }

          set({ workspaces, loading: false });
        } catch (error) {
          logger.error('Failed to load workspaces', error);
          const fallback = localWorkspaceService.getWorkspaces();
          if (fallback.length > 0) {
            set({ workspaces: fallback, loading: false });
          } else {
            set({ error: 'Failed to load workspaces', loading: false });
          }
        }
      },

      createWorkspace: async (data) => {
        set({ loading: true, error: null });
        try {
          const canUseFirebase = isFirebaseConfigured && authService.isAuthenticated();
          let workspace: Workspace;

          if (canUseFirebase) {
            workspace = await firebaseDatabase.createWorkspace(data);
            localWorkspaceService.saveWorkspace(workspace, { markForSync: false });
          } else {
            workspace = localWorkspaceService.createWorkspace(data);
          }

          set({
            currentWorkspace: workspace,
            workspaces: [workspace, ...get().workspaces],
            loading: false
          });
          return workspace;
        } catch (error) {
          logger.error('Failed to create workspace', error);
          try {
            const workspace = localWorkspaceService.createWorkspace(data);
            set({
              currentWorkspace: workspace,
              workspaces: [workspace, ...get().workspaces],
              loading: false,
              error: 'Network issue detected. Workspace saved locally.'
            });
            return workspace;
          } catch (fallbackError) {
            set({ error: 'Failed to create workspace', loading: false });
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
          lastModified: new Date().toISOString()
        };
        set((state) => ({
          currentWorkspace: updated,
          workspaces: state.workspaces.map((workspace) =>
            workspace.code === updated.code ? { ...workspace, ...updates, lastModified: updated.lastModified } : workspace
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
          const canUseFirebase = isFirebaseConfigured && authService.isAuthenticated();
          if (canUseFirebase) {
            await firebaseDatabase.saveWorkspace(currentWorkspace);
            localWorkspaceService.saveWorkspace(currentWorkspace, { markForSync: false });
          } else {
            localWorkspaceService.saveWorkspace(currentWorkspace);
          }
          set({ loading: false });
        } catch (error) {
          logger.error('Failed to save workspace', error);
          localWorkspaceService.saveWorkspace(currentWorkspace);
          set({
            error: 'Network issue. Workspace saved locally.',
            loading: false
          });
        }
      },

      saveAndCreateSnapshot: async () => {
        const { currentWorkspace } = get();
        if (!currentWorkspace) {
          return;
        }

        set({ loading: true });
        let updatedWorkspace: Workspace | null = null;
        try {
          // Create new version snapshot
          const newVersion = versionService.createSnapshot(
            currentWorkspace.bmcData,
            currentWorkspace.description || currentWorkspace.projectDescription || ''
          );

          // Detect pivot if there's a previous version
          const versions = currentWorkspace.versions || [];
          const pivots = currentWorkspace.pivots || [];

          if (versions.length > 0) {
            const previousVersion = versions[versions.length - 1]!;
            const pivot = pivotService.detectPivot(
              previousVersion.bmcData,
              currentWorkspace.bmcData,
              previousVersion.id,
              newVersion.id
            );

            if (pivot) {
              pivots.push(pivot);
            }
          }

          // Update workspace with new version and pivots
          updatedWorkspace = {
            ...currentWorkspace,
            versions: [...versions, newVersion],
            pivots,
            lastModified: new Date().toISOString()
          } as Workspace;

          const canUseFirebase = isFirebaseConfigured && authService.isAuthenticated();
          if (canUseFirebase) {
            await firebaseDatabase.saveWorkspace(updatedWorkspace);
            localWorkspaceService.saveWorkspace(updatedWorkspace, { markForSync: false });
          } else {
            localWorkspaceService.saveWorkspace(updatedWorkspace);
          }
          set({ currentWorkspace: updatedWorkspace, loading: false });
        } catch (error) {
          logger.error('Failed to save snapshot', error);
          const workspaceToPersist = updatedWorkspace ?? currentWorkspace;
          if (workspaceToPersist) {
            localWorkspaceService.saveWorkspace(workspaceToPersist);
          }
          set({
            currentWorkspace: workspaceToPersist,
            error: 'Network issue. Snapshot saved locally.',
            loading: false
          });
        }
      },

      setWorkspace: (workspace) => set({ currentWorkspace: workspace }),
      clearWorkspace: () => set({ currentWorkspace: null, error: null }),
      clearError: () => set({ error: null }),
      assignClassCode: (workspaceCode, classCode) => {
        const { currentWorkspace, workspaces } = get();
        const timestamp = new Date().toISOString();

        const updatedWorkspaces = workspaces.map((workspace) => {
          if (workspace.code !== workspaceCode) { return workspace; }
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
            (workspace) => workspace.code === workspaceCode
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
    }),
    {
      name: 'buffalo-workspace',
      partialize: (state) => ({
        currentWorkspace: state.currentWorkspace,
        workspaces: state.workspaces
      }),
    }
  )
);
