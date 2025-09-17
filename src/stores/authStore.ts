import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { logger } from '../utils/logger';

export type UserRole = 'student' | 'teacher' | 'mentor' | 'admin' | 'guest';

interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  organizationId?: string; // For teachers - their school
  classCode?: string; // For students - their class
  projectCodes: string[]; // All associated project codes
}

interface AuthStore {
  // User state
  user: User | null;
  isAuthenticated: boolean;
  userRole: UserRole;
  
  // Teacher specific
  teacherCode?: string;
  managedClasses: string[];
  
  // Actions
  signIn: (email: string, password: string, role: UserRole) => Promise<boolean>;
  signInAsTeacher: (teacherCode: string, password: string) => Promise<boolean>;
  signOut: () => void;
  updateUser: (updates: Partial<User>) => void;
  addProjectCode: (code: string) => void;
  setRole: (role: UserRole) => void;
}

export const useAuthStore = create<AuthStore>()(
  persist(
    (set, get) => ({
      user: null,
      isAuthenticated: false,
      userRole: 'guest',
      teacherCode: undefined,
      managedClasses: [],
      
      signIn: async (email, _password, role) => {
        // Simulate authentication - in production, this would call an API
        try {
          // For demo purposes, accept any email/password
          const user: User = {
            id: `user_${Date.now()}`,
            name: email.split('@')[0],
            email,
            role,
            projectCodes: []
          };
          
          set({
            user,
            isAuthenticated: true,
            userRole: role
          });
          
          return true;
        } catch (error) {
          logger.error('Sign in error:', error);
          return false;
        }
      },
      
      signInAsTeacher: async (teacherCode, _password) => {
        // Validate teacher code format (TEACH-XXXX)
        if (!teacherCode.match(/^TEACH-[A-Z0-9]{4}$/)) {
          return false;
        }
        
        try {
          // For demo, accept specific teacher codes
          const validTeacherCodes = ['TEACH-DEMO', 'TEACH-UB24', 'TEACH-TEST'];
          
          if (!validTeacherCodes.includes(teacherCode)) {
            // In production, validate against database
            logger.warn('Invalid teacher code');
            return false;
          }
          
          const user: User = {
            id: `teacher_${Date.now()}`,
            name: 'Professor Demo',
            email: `${teacherCode.toLowerCase()}@buffalo.edu`,
            role: 'teacher',
            projectCodes: []
          };
          
          // Load managed classes for this teacher
          const managedClasses = ['ENT-101', 'ENT-201', 'BUS-301'];
          
          set({
            user,
            isAuthenticated: true,
            userRole: 'teacher',
            teacherCode,
            managedClasses
          });
          
          return true;
        } catch (error) {
          logger.error('Teacher sign in error:', error);
          return false;
        }
      },
      
      signOut: () => {
        set({
          user: null,
          isAuthenticated: false,
          userRole: 'guest',
          teacherCode: undefined,
          managedClasses: []
        });
      },
      
      updateUser: (updates) => {
        const currentUser = get().user;
        if (currentUser) {
          set({
            user: { ...currentUser, ...updates }
          });
        }
      },
      
      addProjectCode: (code) => {
        const currentUser = get().user;
        if (currentUser && !currentUser.projectCodes.includes(code)) {
          set({
            user: {
              ...currentUser,
              projectCodes: [...currentUser.projectCodes, code]
            }
          });
        }
      },
      
      setRole: (role) => {
        set({ userRole: role });
      }
    }),
    {
      name: 'buffalo-auth-storage',
      storage: createJSONStorage(() => localStorage)
    }
  )
);