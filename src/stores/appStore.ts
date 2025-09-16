import { create } from 'zustand';

interface AppStore {
  // Loading states
  isLoading: boolean;
  loadingMessage: string;
  
  // Error states
  error: string | null;
  
  // UI states
  sidebarOpen: boolean;
  currentTheme: 'light' | 'dark';
  
  // Actions
  setLoading: (loading: boolean, message?: string) => void;
  setError: (error: string | null) => void;
  toggleSidebar: () => void;
  setSidebarOpen: (open: boolean) => void;
  toggleTheme: () => void;
  clearError: () => void;
}

export const useAppStore = create<AppStore>((set) => ({
  // Initial states
  isLoading: false,
  loadingMessage: '',
  error: null,
  sidebarOpen: false,
  currentTheme: 'dark',
  
  // Actions
  setLoading: (loading, message = '') => 
    set({ isLoading: loading, loadingMessage: message }),
  
  setError: (error) => 
    set({ error }),
  
  toggleSidebar: () => 
    set((state) => ({ sidebarOpen: !state.sidebarOpen })),
  
  setSidebarOpen: (open) => 
    set({ sidebarOpen: open }),
  
  toggleTheme: () => 
    set((state) => ({ 
      currentTheme: state.currentTheme === 'light' ? 'dark' : 'light' 
    })),
  
  clearError: () => 
    set({ error: null })
}));