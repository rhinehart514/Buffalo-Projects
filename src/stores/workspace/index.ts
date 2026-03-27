import type { StateCreator } from "zustand";
import { create } from "zustand";
import { persist } from "zustand/middleware";

import { logger } from "../../utils/logger";

import { createCanvasSlice } from "./canvasSlice";
import { createCoreSlice } from "./coreSlice";
import { createEncryptionSlice } from "./encryptionSlice";
import type { WorkspaceStore } from "./types";

export type { WorkspaceStore } from "./types";

const createWorkspaceStore = () => {
  const baseStore: StateCreator<WorkspaceStore> = (...a) => ({
    ...createCoreSlice(...a),
    ...createCanvasSlice(...a),
    ...createEncryptionSlice(...a),
  });

  if (typeof window === "undefined") {
    return create<WorkspaceStore>()(baseStore);
  }

  return create<WorkspaceStore>()(
    persist(baseStore, {
      name: "buffalo-workspace",
      version: 3,
      partialize: (state) => ({
        currentWorkspace: state.currentWorkspace,
        workspaces: state.workspaces,
      }),
      migrate: (persistedState: unknown, version: number) => {
        const state = persistedState as Record<string, unknown>;
        if (version === 0) {
          const migratedState = { ...state };
          const currentWorkspace = migratedState["currentWorkspace"] as Record<
            string,
            unknown
          > | null;
          if (currentWorkspace && !currentWorkspace["evidenceLinks"]) {
            currentWorkspace["evidenceLinks"] = {};
          }
          const workspaces = migratedState["workspaces"] as
            | Array<Record<string, unknown>>
            | undefined;
          if (workspaces) {
            migratedState["workspaces"] = workspaces.map((ws) => ({
              ...ws,
              evidenceLinks: ws["evidenceLinks"] || {},
            }));
          }
          return migratedState as unknown as WorkspaceStore;
        }
        if (version === 1) {
          const migratedState = { ...state };
          const currentWorkspace = migratedState["currentWorkspace"] as Record<
            string,
            unknown
          > | null;
          if (currentWorkspace) {
            const { projectType: _projectType, ...rest } = currentWorkspace;
            migratedState["currentWorkspace"] = rest;
          }
          const workspaces = migratedState["workspaces"] as
            | Array<Record<string, unknown>>
            | undefined;
          if (workspaces) {
            migratedState["workspaces"] = workspaces.map((ws) => {
              const { projectType: _projectType, ...rest } = ws;
              return rest;
            });
          }
          return migratedState as unknown as WorkspaceStore;
        }
        if (version === 2) {
          const migratedState = { ...state };
          const currentWorkspace = migratedState["currentWorkspace"] as Record<
            string,
            unknown
          > | null;
          if (
            currentWorkspace &&
            currentWorkspace["lookingFor"] &&
            !currentWorkspace["asks"]
          ) {
            currentWorkspace["asks"] = currentWorkspace["lookingFor"];
          }
          const workspaces = migratedState["workspaces"] as
            | Array<Record<string, unknown>>
            | undefined;
          if (workspaces) {
            migratedState["workspaces"] = workspaces.map((ws) => {
              if (ws["lookingFor"] && !ws["asks"]) {
                return { ...ws, asks: ws["lookingFor"] };
              }
              return ws;
            });
          }
          return migratedState as unknown as WorkspaceStore;
        }
        return state as unknown as WorkspaceStore;
      },
      onRehydrateStorage: () => {
        return (_state, error) => {
          if (error) {
            logger.error("Workspace store hydration failed:", error);
          }
        };
      },
    }),
  );
};

export const useWorkspaceStore = createWorkspaceStore();
