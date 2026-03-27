import type { StateCreator } from "zustand";
import { create } from "zustand";
import { persist } from "zustand/middleware";

import { isFirebaseConfigured } from "../services/firebase";
import { authService, type User } from "../services/firebaseAuth";
import { logger } from "../utils/logger";

import type { BuilderMode } from "@/types/accelerator";

interface AuthState {
  user: User | null;
  loading: boolean;
  initialized: boolean;
  error: string | null;
  builderHandle: string | null;
  builderMode: BuilderMode | null;
  mentorMode: boolean;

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
  setBuilderMode: (mode: BuilderMode) => void;
  setMentorMode: (on: boolean) => void;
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
    loading: true,
    initialized: false,
    error: null,
    builderHandle: null,
    builderMode: null,
    mentorMode: false,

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

        const resolvedUser = await authService.waitForAuthInit();

        // If waitForAuthInit timed out (returned null) but we have a
        // persisted user in zustand/localStorage, keep it — don't null
        // out a valid session just because Firebase was slow to respond.
        // This prevents the redirect loop on slow networks.
        const currentState = useAuthStore.getState();
        const user =
          resolvedUser ?? (currentState.user ? currentState.user : null);

        // If user has a persisted session (IndexedDB), ensure the middleware
        // cookie exists BEFORE setting loading=false (which triggers redirects).
        if (user && typeof document !== "undefined") {
          await fetch("/api/auth/session", { method: "POST" }).catch(
            () => undefined,
          );
        }
        set({ user, loading: false, initialized: true });

        // Track whether we've seen a real auth resolution after init.
        // Firebase's onAuthStateChange fires null briefly before resolving
        // the persisted session — clearing the cookie on that transient null
        // causes a redirect loop (middleware sees no cookie → sends to signin).
        let initialAuthResolved = false;

        authService.onAuthStateChange((freshUser) => {
          if (!initialAuthResolved) {
            initialAuthResolved = true;
            // Skip the first callback — waitForAuthInit already gave us
            // the real state above. Don't redundantly set state (which
            // can flash the layout with a stale value).
            return;
          }

          // After init, clear cookie only on genuine sign-out (user → null)
          if (!freshUser && typeof document !== "undefined") {
            // Use client-side clear here (fire-and-forget, no await in callback)
            document.cookie = "buffalo-auth=; path=/; max-age=0";
            fetch("/api/auth/session", { method: "DELETE" }).catch(
              /* intentional no-op: best-effort server-side cookie clear */
              () => undefined,
            );
          }
          set({ user: freshUser, loading: false });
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
          set({
            user: null,
            loading: false,
            builderHandle: null,
            builderMode: null,
          });
          return;
        }

        await authService.signOut();
        // Cookie already cleared in firebaseAuth.signOut() via API route
        set({
          user: null,
          loading: false,
          builderHandle: null,
          builderMode: null,
          mentorMode: false,
        });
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
    setBuilderMode: (mode) => set({ builderMode: mode }),
    setMentorMode: (on) => set({ mentorMode: on }),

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
        builderMode: state.builderMode,
        mentorMode: state.mentorMode,
      }),
    }),
  );
};

export const useAuthStore = createAuthStore();
