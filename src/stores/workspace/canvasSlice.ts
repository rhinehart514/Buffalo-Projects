import type { StateCreator } from "zustand";

import { PivotDetectionService } from "../../domain/services/PivotDetectionService";
import { VersionService } from "../../domain/services/VersionService";
import { isFirebaseConfigured } from "../../services/firebase";
import { authService } from "../../services/firebaseAuth";
import { firebaseDatabase } from "../../services/firebaseDatabase";
import { localWorkspaceService } from "../../services/localWorkspaceService";
import type { Workspace } from "../../types";
import { logger } from "../../utils/logger";

import type { CanvasSlice, EvidenceLinkMap, WorkspaceStore } from "./types";

const versionService = new VersionService();
const pivotService = new PivotDetectionService();

export const createCanvasSlice: StateCreator<
  WorkspaceStore,
  [],
  [],
  CanvasSlice
> = (set, get) => ({
  saveAndCreateSnapshot: async (note) => {
    const { currentWorkspace } = get();
    if (!currentWorkspace) {
      return false;
    }

    set({ loading: true });

    let updatedWorkspace: Workspace | null = null;
    try {
      const snapshotNote = note?.trim();
      const newVersion = versionService.createSnapshot(
        currentWorkspace.bmcData,
        currentWorkspace.description ||
          currentWorkspace.projectDescription ||
          "",
        snapshotNote && snapshotNote.length > 0 ? snapshotNote : undefined,
      );

      const versions = currentWorkspace.versions || [];
      const pivots = currentWorkspace.pivots || [];
      let pivotDetected = false;

      if (versions.length > 0) {
        const previousVersion = versions[versions.length - 1]!;
        const pivot = pivotService.detectPivot(
          previousVersion.bmcData,
          currentWorkspace.bmcData,
          previousVersion.id,
          newVersion.id,
        );

        if (pivot) {
          pivots.push(pivot);
          pivotDetected = true;
        }
      }

      const updatedVersions = [...versions, newVersion];
      const trimmedVersions = updatedVersions.slice(-50);

      // Create journal entry automatically when snapshot is saved
      const journal = currentWorkspace.journal || [];
      const journalEntry = {
        id: `journal-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
        timestamp: new Date().toISOString(),
        content: snapshotNote || `Snapshot ${newVersion.snapshot} saved`,
        linkedVersion: newVersion.id,
      };

      updatedWorkspace = {
        ...currentWorkspace,
        versions: trimmedVersions,
        pivots,
        journal: [...journal, journalEntry],
        lastModified: new Date().toISOString(),
      } as Workspace;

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
      set({ currentWorkspace: updatedWorkspace, loading: false });
      return pivotDetected;
    } catch (error) {
      logger.error("Failed to save snapshot", error);
      const workspaceToPersist = updatedWorkspace ?? currentWorkspace;
      if (workspaceToPersist) {
        localWorkspaceService.saveWorkspace(workspaceToPersist);
      }
      set({
        currentWorkspace: workspaceToPersist,
        error: "Network issue. Snapshot saved locally.",
        loading: false,
      });
      return false;
    }
  },

  restoreVersion: async (versionId) => {
    const { currentWorkspace } = get();
    if (!currentWorkspace) {
      return;
    }

    const version = currentWorkspace.versions.find(
      (entry) => entry.id === versionId,
    );
    if (!version) {
      logger.warn("Requested version not found", versionId);
      return;
    }

    const updatedWorkspace: Workspace = {
      ...currentWorkspace,
      bmcData: { ...version.bmcData },
      projectDescription: version.projectDescription,
      lastModified: new Date().toISOString(),
    };

    set({ loading: true });
    try {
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

      set({ currentWorkspace: updatedWorkspace, loading: false });
    } catch (error) {
      logger.error("Failed to restore workspace version", error);
      localWorkspaceService.saveWorkspace(updatedWorkspace);
      set({
        currentWorkspace: updatedWorkspace,
        loading: false,
        error: "Network issue. Restored version saved locally.",
      });
    }
  },

  linkEvidence: (documentId, blockId) => {
    const { currentWorkspace } = get();
    if (!currentWorkspace) {
      return;
    }

    const existingLinks = currentWorkspace.evidenceLinks ?? {};
    const currentDocIds = new Set(existingLinks[blockId] ?? []);
    currentDocIds.add(documentId);

    const documents = currentWorkspace.documents.map((doc) =>
      doc.id === documentId
        ? {
            ...doc,
            linkedFields: Array.from(
              new Set([...(doc.linkedFields ?? []), blockId]),
            ),
          }
        : doc,
    );

    const nextLinks: EvidenceLinkMap = {
      ...(existingLinks as EvidenceLinkMap),
      [blockId]: Array.from(currentDocIds),
    };

    get().updateWorkspace({
      documents,
      evidenceLinks: nextLinks,
    });
  },

  unlinkEvidence: (documentId, blockId) => {
    const { currentWorkspace } = get();
    if (!currentWorkspace) {
      return;
    }

    const existingLinks = currentWorkspace.evidenceLinks ?? {};
    const docIds = new Set(existingLinks[blockId] ?? []);
    if (!docIds.has(documentId)) {
      return;
    }
    docIds.delete(documentId);

    const nextLinks: EvidenceLinkMap = {
      ...(existingLinks as EvidenceLinkMap),
    };
    if (docIds.size > 0) {
      nextLinks[blockId] = Array.from(docIds);
    } else {
      delete nextLinks[blockId];
    }

    const documents = currentWorkspace.documents.map((doc) =>
      doc.id === documentId
        ? {
            ...doc,
            linkedFields: (doc.linkedFields ?? []).filter(
              (field) => field !== blockId,
            ),
          }
        : doc,
    );

    get().updateWorkspace({ documents, evidenceLinks: nextLinks });
  },
});
