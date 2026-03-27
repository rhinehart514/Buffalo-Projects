import type { StateCreator } from "zustand";

import {
  encryptWorkspace,
  decryptWorkspace,
  isEncryptedWorkspace,
  generateKeyHint,
  type EncryptedWorkspace,
} from "../../services/encryptionService";
import { isFirebaseConfigured } from "../../services/firebase";
import { authService } from "../../services/firebaseAuth";
import { firebaseDatabase } from "../../services/firebaseDatabase";
import { localWorkspaceService } from "../../services/localWorkspaceService";
import type { Workspace } from "../../types";
import { logger } from "../../utils/logger";

import type { EncryptionSlice, WorkspaceStore } from "./types";

export const createEncryptionSlice: StateCreator<
  WorkspaceStore,
  [],
  [],
  EncryptionSlice
> = (set, get) => ({
  encryptionKey: null,
  encryptionEnabled: false,
  encryptionKeyHint: null,

  setEncryptionKey: (key) => {
    if (key) {
      set({
        encryptionKey: key,
        encryptionEnabled: true,
        encryptionKeyHint: generateKeyHint(key),
      });
    } else {
      set({
        encryptionKey: null,
        encryptionEnabled: false,
        encryptionKeyHint: null,
      });
    }
  },

  enableEncryption: async (password) => {
    const { currentWorkspace } = get();
    if (!currentWorkspace) {
      throw new Error("No workspace to encrypt");
    }

    set({ loading: true, error: null });
    try {
      get().setEncryptionKey(password);

      const encryptedWorkspace = {
        ...currentWorkspace,
        isEncrypted: true,
        encryptionKeyHint: generateKeyHint(password),
        lastModified: new Date().toISOString(),
      };

      const canUseFirebase =
        isFirebaseConfigured && authService.isAuthenticated();

      if (canUseFirebase) {
        const encrypted = encryptWorkspace(
          encryptedWorkspace,
          password,
        ) as unknown as Workspace;
        await firebaseDatabase.saveWorkspace(encrypted);
      }

      localWorkspaceService.saveWorkspace(encryptedWorkspace);

      set({
        currentWorkspace: encryptedWorkspace,
        loading: false,
      });
    } catch (error) {
      logger.error("Failed to enable encryption", error);
      get().setEncryptionKey(null);
      set({
        error: "Failed to enable encryption",
        loading: false,
      });
      throw error;
    }
  },

  disableEncryption: async () => {
    const { currentWorkspace } = get();
    if (!currentWorkspace) {
      throw new Error("No workspace to decrypt");
    }

    set({ loading: true, error: null });
    try {
      const decryptedWorkspace = {
        ...currentWorkspace,
        isEncrypted: false,
        encryptionKeyHint: undefined,
        lastModified: new Date().toISOString(),
      };

      const canUseFirebase =
        isFirebaseConfigured && authService.isAuthenticated();

      if (canUseFirebase) {
        await firebaseDatabase.saveWorkspace(decryptedWorkspace);
      }

      localWorkspaceService.saveWorkspace(decryptedWorkspace);
      get().setEncryptionKey(null);

      set({
        currentWorkspace: decryptedWorkspace,
        loading: false,
      });
    } catch (error) {
      logger.error("Failed to disable encryption", error);
      set({
        error: "Failed to disable encryption",
        loading: false,
      });
      throw error;
    }
  },

  decryptCurrentWorkspace: async (password) => {
    const { currentWorkspace } = get();
    if (!currentWorkspace) {
      return Promise.resolve(false);
    }

    if (isEncryptedWorkspace(currentWorkspace)) {
      try {
        const decrypted = decryptWorkspace(
          currentWorkspace as unknown as EncryptedWorkspace,
          password,
        );
        get().setEncryptionKey(password);
        set({ currentWorkspace: decrypted });
        return true;
      } catch (error) {
        logger.error("Failed to decrypt workspace", error);
        return false;
      }
    }

    get().setEncryptionKey(password);
    return true;
  },
});
