import type { StateCreator } from "zustand";
import { create } from "zustand";
import { persist } from "zustand/middleware";

import { isFirebaseConfigured } from "../services/firebase";
import { authService, type User } from "../services/firebaseAuth";
import { logger } from "../utils/logger";

interface AuthState {
  user: User | null;
  loading: boolean;
  error: string | null;
  builderHandle: string | null;

  initialize: () => Promise<void>;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (
    email: string,
    password: string,
    profile: {
      firstName?: string;
      lastName?: string;
      buffaloConnection?: string;
      entrepreneurshipExperience?:
        | "student"
        | "first_time"
        | "serial"
        | "educator";
    },
  ) => Promise<void>;
  signOut: () => Promise<void>;
  updateProfile: (updates: Partial<User>) => Promise<void>;
  setBuilderHandle: (handle: string) => void;
  clearError: () => void;
}

function requireFirebase() {
  if (!isFirebaseConfigured) {
    throw new Error(
      "Authentication requires Firebase configuration. Running in local mode.",
    );
  }
}

const createAuthStore = () => {
  const baseStore: StateCreator<AuthState> = (set) => ({
    user: null,
    loading: false,
    error: null,
    builderHandle: null,

    initialize: async () => {
      try {
        set({ loading: true });

        if (!isFirebaseConfigured) {
          set({
            loading: false,
            error: "Authentication is not configured. Running in local mode.",
          });
          return;
        }

        const user = await authService.waitForAuthInit();
        set({ user, loading: false });

        authService.onAuthStateChange((user) => {
          // Safety net: clear session cookie when auth state becomes null
          if (!user && typeof document !== "undefined") {
            document.cookie = "buffalo-auth=; path=/; max-age=0";
          }
          set({ user, loading: false });
        });
      } catch (error) {
        logger.error("Auth initialization error:", error);
        set({ loading: false, error: "Failed to initialize authentication" });
      }
    },

    signIn: async (email, password) => {
      try {
        set({ loading: true, error: null });
        requireFirebase();
        const user = await authService.signIn(email, password);
        set({ user, loading: false });
      } catch (error: unknown) {
        const message =
          error instanceof Error ? error.message : "Sign in failed";
        set({ loading: false, error: message });
        throw error;
      }
    },

    signUp: async (email, password, profile) => {
      try {
        set({ loading: true, error: null });
        requireFirebase();
        const user = await authService.register(email, password, profile);
        set({ user, loading: false });
      } catch (error: unknown) {
        const message =
          error instanceof Error ? error.message : "Sign up failed";
        set({ loading: false, error: message });
        throw error;
      }
    },

    signOut: async () => {
      try {
        set({ loading: true, error: null });

        if (!isFirebaseConfigured) {
          set({ user: null, loading: false, builderHandle: null });
          return;
        }

        await authService.signOut();
        // Clear session cookie (also cleared in firebaseAuth.ts, but belt-and-suspenders)
        if (typeof document !== "undefined") {
          document.cookie = "buffalo-auth=; path=/; max-age=0";
        }
        set({ user: null, loading: false, builderHandle: null });
      } catch (error: unknown) {
        const message =
          error instanceof Error ? error.message : "Sign out failed";
        set({ loading: false, error: message });
        throw error;
      }
    },

    updateProfile: async (updates) => {
      try {
        set({ loading: true, error: null });
        requireFirebase();
        const user = await authService.updateUserProfile(updates);
        set({ user, loading: false });
      } catch (error: unknown) {
        const message =
          error instanceof Error ? error.message : "Profile update failed";
        set({ loading: false, error: message });
        throw error;
      }
    },

    setBuilderHandle: (handle) => set({ builderHandle: handle }),

    clearError: () => set({ error: null }),
  });

  if (typeof window === "undefined") {
    return create<AuthState>()(baseStore);
  }

  return create<AuthState>()(
    persist(baseStore, {
      name: "auth-storage",
      partialize: (state) => ({
        user: state.user,
        builderHandle: state.builderHandle,
      }),
    }),
  );
};

export const useAuthStore = createAuthStore();
