import type { StateCreator } from "zustand";
import { create } from "zustand";
import { persist } from "zustand/middleware";

import { logger } from "../utils/logger";

import type { BuilderMode } from "@/domain/builderContract";
import type { User } from "@/domain/authUser";

interface AuthState {
  user: User | null;
  loading: boolean;
  submitting: boolean;
  initialized: boolean;
  error: string | null;
  builderHandle: string | null;
  builderMode: BuilderMode | null;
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
  setBuilderHandle: (handle: string) => void;
  setBuilderMode: (mode: BuilderMode) => void;
  clearError: () => void;
}

/**
 * Firebase loads on first use so pages that only read auth state do not ship
 * it in their initial bundle. Null means Firebase is not configured.
 */
async function loadAuthService() {
  const [{ isFirebaseConfigured }, { authService }] = await Promise.all([
    import("../services/firebaseClientApp"),
    import("../services/firebaseAuth"),
  ]);
  return isFirebaseConfigured ? authService : null;
}

async function requireAuthService() {
  const authService = await loadAuthService();
  if (!authService) {
    throw new Error(
      "Authentication requires Firebase configuration. Running in local mode.",
    );
  }
  return authService;
}

const createAuthStore = () => {
  let initializePromise: Promise<void> | null = null;
  let unsubscribeAuth: (() => void) | null = null;
  const baseStore: StateCreator<AuthState> = (set) => ({
    user: null,
    loading: true,
    submitting: false,
    initialized: false,
    error: null,
    builderHandle: null,
    builderMode: null,

    initialize: () => {
      if (initializePromise) {
        return initializePromise;
      }
      if (useAuthStore.getState().initialized && unsubscribeAuth) {
        return Promise.resolve();
      }
      initializePromise = (async () => {
        try {
          set({ loading: true });

          const authService = await loadAuthService();
          if (!authService) {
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

          unsubscribeAuth?.();
          unsubscribeAuth = authService.onAuthStateChange((freshUser) => {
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
      })().finally(() => {
        initializePromise = null;
      });
      return initializePromise;
    },

    signIn: async (email, password) => {
      try {
        set({ submitting: true, error: null });
        const authService = await requireAuthService();
        const user = await authService.signIn(email, password);
        set({ user, submitting: false });
      } catch (error: unknown) {
        const message =
          error instanceof Error ? error.message : "Sign in failed";
        set({ submitting: false, error: message });
        throw error;
      }
    },

    signUp: async (email, password, profile) => {
      try {
        set({ submitting: true, error: null });
        const authService = await requireAuthService();
        const user = await authService.register(email, password, profile);
        set({ user, submitting: false });
      } catch (error: unknown) {
        const message =
          error instanceof Error ? error.message : "Sign up failed";
        set({ submitting: false, error: message });
        throw error;
      }
    },

    signOut: async () => {
      try {
        set({ submitting: true, error: null });

        const authService = await loadAuthService();
        if (!authService) {
          set({
            user: null,
            submitting: false,
            builderHandle: null,
            builderMode: null,
          });
          return;
        }

        await authService.signOut();
        // Cookie already cleared in firebaseAuth.signOut() via API route
        set({
          user: null,
          submitting: false,
          builderHandle: null,
          builderMode: null,
        });
      } catch (error: unknown) {
        const message =
          error instanceof Error ? error.message : "Sign out failed";
        set({ submitting: false, error: message });
        throw error;
      }
    },

    setBuilderHandle: (handle) => set({ builderHandle: handle }),
    setBuilderMode: (mode) => set({ builderMode: mode }),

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
      }),
    }),
  );
};

export const useAuthStore = createAuthStore();
