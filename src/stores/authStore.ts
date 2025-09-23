import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { logger } from '../utils/logger';
import { authService, User as FirebaseUser } from '../services/firebaseAuth';
import { migrationService } from '../services/migrationService';
import { ProjectService } from '../services/projectService';

export type UserRole = 'student' | 'teacher' | 'mentor' | 'admin' | 'guest';

interface AuthStore {
  // User state
  user: FirebaseUser | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  error: string | null;

  // Migration state
  migrationStatus: 'pending' | 'in_progress' | 'completed' | 'error' | null;
  migrationError: string | null;

  // Actions
  initialize: () => Promise<void>;
  signIn: (email: string, password: string) => Promise<FirebaseUser>;
  signInAsTeacher: (teacherCode: string, password: string) => Promise<FirebaseUser>;
  signUp: (email: string, password: string, profile: {
    firstName?: string;
    lastName?: string;
    buffaloConnection?: string;
    entrepreneurshipExperience?: 'student' | 'first_time' | 'serial' | 'educator';
  }) => Promise<FirebaseUser>;
  signOut: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  updateProfile: (updates: Partial<FirebaseUser>) => Promise<FirebaseUser>;

  // Migration actions
  checkMigrationNeeded: () => boolean;
  startMigration: () => Promise<void>;
  completeMigration: () => void;

  // State management
  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
  clearError: () => void;
}

export const useAuthStore = create<AuthStore>()(
  persist(
    (set, get) => ({
      user: null,
      isAuthenticated: false,
      isLoading: true,
      error: null,
      migrationStatus: null,
      migrationError: null,

      initialize: async () => {
        set({ isLoading: true, error: null });

        try {
          // Wait for Firebase auth to initialize
          const user = await authService.waitForAuthInit();

          set({
            user,
            isAuthenticated: !!user,
            isLoading: false
          });

          // Check if migration is needed
          if (user && get().checkMigrationNeeded()) {
            set({ migrationStatus: 'pending' });
          }

          // Set up auth state listener
          authService.onAuthStateChange((user) => {
            set({
              user,
              isAuthenticated: !!user,
              isLoading: false
            });
          });

        } catch (error) {
          logger.error('Auth initialization error:', error);
          set({
            error: error instanceof Error ? error.message : 'Authentication initialization failed',
            isLoading: false
          });
        }
      },

      signIn: async (email, password) => {
        set({ isLoading: true, error: null });

        try {
          // Handle demo accounts (development only)
          if (import.meta.env.DEV && email === 'demo@student.buffalo.edu' && password === 'demo') {
            const demoUser = {
              uid: 'demo-student-001',
              email: 'demo@student.buffalo.edu',
              displayName: 'Demo Student',
              photoURL: null,
              emailVerified: true,
              firstName: 'Demo',
              lastName: 'Student',
              buffaloConnection: 'UB Student',
              entrepreneurshipExperience: 'student' as const,
              theme: 'dark' as const,
              notificationsEnabled: true,
              onboardingCompleted: true,
              subscriptionTier: 'student' as const,
              subscriptionStatus: 'active' as const
            };

            set({
              user: demoUser,
              isAuthenticated: true,
              isLoading: false
            });

            // Check if migration is needed after successful sign in
            if (get().checkMigrationNeeded()) {
              set({ migrationStatus: 'pending' });
            }

            return demoUser;
          }

          // Handle demo mentor account (development only)
          if (import.meta.env.DEV && email === 'demo@mentor.buffalo.edu' && password === 'demo') {
            const demoUser = {
              uid: 'demo-mentor-001',
              email: 'demo@mentor.buffalo.edu',
              displayName: 'Demo Mentor',
              photoURL: null,
              emailVerified: true,
              firstName: 'Demo',
              lastName: 'Mentor',
              buffaloConnection: 'Buffalo Business Community',
              entrepreneurshipExperience: 'serial' as const,
              theme: 'dark' as const,
              notificationsEnabled: true,
              onboardingCompleted: true,
              subscriptionTier: 'professional' as const,
              subscriptionStatus: 'active' as const
            };

            set({
              user: demoUser,
              isAuthenticated: true,
              isLoading: false
            });

            return demoUser;
          }

          // Regular Firebase authentication
          const user = await authService.signIn(email, password);

          set({
            user,
            isAuthenticated: true,
            isLoading: false
          });

          // Check if migration is needed after successful sign in
          if (get().checkMigrationNeeded()) {
            set({ migrationStatus: 'pending' });
          }

          // Process any pending Firebase syncs
          ProjectService.processPendingFirebaseSyncs().catch(error =>
            logger.warn('Failed to process pending syncs:', error)
          );

          return user;
        } catch (error) {
          logger.error('Sign in error:', error);
          const errorMessage = error instanceof Error ? error.message : 'Sign in failed';
          set({
            error: errorMessage,
            isLoading: false
          });
          throw error;
        }
      },

      signInAsTeacher: async (teacherCode, password) => {
        set({ isLoading: true, error: null });

        try {
          // Handle demo teacher account (development only)
          if (import.meta.env.DEV && teacherCode === 'TEACH-DEMO' && password === 'demo') {
            const demoTeacher = {
              uid: 'demo-teacher-001',
              email: 'demo@teacher.buffalo.edu',
              displayName: 'Demo Professor',
              photoURL: null,
              emailVerified: true,
              firstName: 'Demo',
              lastName: 'Professor',
              buffaloConnection: 'UB Faculty',
              entrepreneurshipExperience: 'educator' as const,
              theme: 'dark' as const,
              notificationsEnabled: true,
              onboardingCompleted: true,
              subscriptionTier: 'institutional' as const,
              subscriptionStatus: 'active' as const
            };

            set({
              user: demoTeacher,
              isAuthenticated: true,
              isLoading: false
            });

            return demoTeacher;
          }

          // For real teacher codes, we'd need to look them up in a database
          // For now, throw an error for non-demo codes
          throw new Error('Invalid teacher code or password');
        } catch (error) {
          logger.error('Teacher sign in error:', error);
          const errorMessage = error instanceof Error ? error.message : 'Sign in failed';
          set({
            error: errorMessage,
            isLoading: false
          });
          throw error;
        }
      },

      signUp: async (email, password, profile) => {
        set({ isLoading: true, error: null });

        try {
          const user = await authService.register(email, password, profile);

          set({
            user,
            isAuthenticated: true,
            isLoading: false
          });

          // Check if migration is needed for new user
          if (get().checkMigrationNeeded()) {
            set({ migrationStatus: 'pending' });
          }

          return user;
        } catch (error) {
          logger.error('Sign up error:', error);
          const errorMessage = error instanceof Error ? error.message : 'Sign up failed';
          set({
            error: errorMessage,
            isLoading: false
          });
          throw error;
        }
      },

      signOut: async () => {
        set({ isLoading: true, error: null });

        try {
          await authService.signOut();

          set({
            user: null,
            isAuthenticated: false,
            isLoading: false,
            migrationStatus: null,
            migrationError: null
          });
        } catch (error) {
          logger.error('Sign out error:', error);
          set({
            error: error instanceof Error ? error.message : 'Sign out failed',
            isLoading: false
          });
          throw error;
        }
      },

      resetPassword: async (email) => {
        set({ error: null });

        try {
          await authService.resetPassword(email);
        } catch (error) {
          logger.error('Password reset error:', error);
          const errorMessage = error instanceof Error ? error.message : 'Password reset failed';
          set({ error: errorMessage });
          throw error;
        }
      },

      updateProfile: async (updates) => {
        set({ isLoading: true, error: null });

        try {
          const user = await authService.updateUserProfile(updates);

          set({
            user,
            isLoading: false
          });

          return user;
        } catch (error) {
          logger.error('Profile update error:', error);
          const errorMessage = error instanceof Error ? error.message : 'Profile update failed';
          set({
            error: errorMessage,
            isLoading: false
          });
          throw error;
        }
      },

      checkMigrationNeeded: () => {
        const { user, migrationStatus } = get();
        return !!(user && migrationStatus !== 'completed' && migrationService.hasLocalStorageData());
      },

      startMigration: async () => {
        if (!get().user) {
          throw new Error('User must be authenticated to migrate data');
        }

        set({ migrationStatus: 'in_progress', migrationError: null });
        migrationService.setMigrationInProgress(true);

        try {
          const result = await migrationService.migrateToFirebase();

          if (result.success) {
            set({ migrationStatus: 'completed' });
            logger.info(`Migration completed: ${result.migratedWorkspaces} workspaces migrated`);
          } else {
            set({
              migrationStatus: 'error',
              migrationError: result.errors.join(', ')
            });
            logger.error('Migration failed:', result.errors);
          }

          migrationService.setMigrationInProgress(false);
        } catch (error) {
          logger.error('Migration error:', error);
          const errorMessage = error instanceof Error ? error.message : 'Migration failed';
          set({
            migrationStatus: 'error',
            migrationError: errorMessage
          });
          migrationService.setMigrationInProgress(false);
          throw error;
        }
      },

      completeMigration: () => {
        set({ migrationStatus: 'completed', migrationError: null });
      },

      setLoading: (loading) => {
        set({ isLoading: loading });
      },

      setError: (error) => {
        set({ error });
      },

      clearError: () => {
        set({ error: null, migrationError: null });
      }
    }),
    {
      name: 'buffalo-auth-storage',
      storage: createJSONStorage(() => localStorage),
      // Only persist migration status to avoid auth conflicts
      partialize: (state) => ({
        migrationStatus: state.migrationStatus
      })
    }
  )
);