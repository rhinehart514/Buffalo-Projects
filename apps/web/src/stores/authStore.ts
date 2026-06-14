import type { StateCreator } from "zustand";
import { create } from "zustand";
import { persist } from "zustand/middleware";

import { isFirebaseConfigured } from "../services/firebase";
import { authService, type User } from "../services/firebaseAuth";
import { logger } from "../utils/logger";

import type { BuilderMode } from "@/types/domain";

interface AuthState {
  user: User | null;
  loading: boolean;
  initialized: boolean;
  error: string | null;
  builderHandle: string | null;
  builderMode: BuilderMode | null;
  mentorMode: boolean;
  /**
   * Whether the opportunity-routing surface is open for this builder. Driven by
   * real readiness (computed in the workspace), NOT persisted — it is recomputed
   * each session so a stale unlock never survives a record that thinned out.
   * The nav reads it to reveal "Opportunities" adaptively.
   */
  routingUnlocked: boolean;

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
  setRoutingUnlocked: (on: boolean) => void;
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
    routingUnlocked: false,

    initialize: async () => {
      try {
        set({ loading: true });

        if (!isFirebaseConfigured) {
          set({
            loading: false,
            initialized: true,
            error: "Authentication is not configured. Running in local mode.",
          });
          return;
        }

        const { user: resolvedUser, timedOut } =
          await authService.waitForAuthInit();
        const currentState = useAuthStore.getState();

        // Only fall back to the persisted user when Firebase timed out (slow
        // network) — keeping a valid session alive prevents redirect loops.
        // When Firebase *resolves* to null it is authoritative: nobody is
        // signed in. Resurrecting the persisted user there is what created
        // zombie sessions — the UI looked logged in but had no live token, so
        // GitHub connect and every other authed call silently dead-ended.
        const user = timedOut
          ? (resolvedUser ?? currentState.user ?? null)
          : resolvedUser;

        // Zombie session: Firebase authoritatively signed out, but stale state
        // survived in localStorage. Clear it (and the server cookie + cached
        // handle/mode) so the app falls back to a clean signed-out state and
        // offers a real sign-in instead of half-broken authenticated surfaces.
        const zombieSession =
          !timedOut && !resolvedUser && Boolean(currentState.user);

        if (zombieSession) {
          if (typeof document !== "undefined") {
            await fetch("/api/auth/session", { method: "DELETE" }).catch(
              () => undefined,
            );
          }
          set({
            user: null,
            loading: false,
            initialized: true,
            builderHandle: null,
            builderMode: null,
            mentorMode: false,
            routingUnlocked: false,
          });
        } else {
          // If user has a persisted session (IndexedDB), ensure the middleware
          // cookie exists BEFORE setting loading=false (which triggers redirects).
          if (user && typeof document !== "undefined") {
            await fetch("/api/auth/session", { method: "POST" }).catch(
              () => undefined,
            );
          }
          set({ user, loading: false, initialized: true });
        }

        authService.onAuthStateChange((freshUser) => {
          const currentState = useAuthStore.getState();

          // After init, clear cookie only on genuine sign-out (user → null)
          if (
            !freshUser &&
            currentState.user &&
            typeof document !== "undefined"
          ) {
            // Clear httpOnly cookie via API (fire-and-forget, no await in callback)
            fetch("/api/auth/session", { method: "DELETE" }).catch(
              () => undefined,
            );
          }

          // A passive sign-out (token expiry mid-session) must also drop the
          // cached handle/mode, or the nav keeps linking to a stale public page.
          if (!freshUser) {
            set({
              user: null,
              loading: false,
              initialized: true,
              builderHandle: null,
              builderMode: null,
            });
          } else {
            set({ user: freshUser, loading: false, initialized: true });
          }
        });
      } catch (error) {
        logger.error("Auth initialization error:", error);
        set({
          loading: false,
          initialized: true,
          error: "Failed to initialize authentication",
        });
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
          routingUnlocked: false,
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
    setRoutingUnlocked: (on) => set({ routingUnlocked: on }),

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
