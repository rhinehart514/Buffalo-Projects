/**
 * Chat Store
 *
 * Manages state for the AI Chat widget:
 * - Chat messages (persisted to localStorage)
 * - Panel open/close state
 * - Rate limit tracking
 * - Loading state
 */

import { create } from "zustand";
import { persist } from "zustand/middleware";

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  timestamp: number;
}

interface ChatState {
  messages: ChatMessage[];
  isPanelOpen: boolean;
  isLoading: boolean;
  remaining: number | null;
  resetAt: number | null;
  error: string | null;

  togglePanel: () => void;
  openPanel: () => void;
  closePanel: () => void;
  addMessage: (role: "user" | "assistant", content: string) => void;
  setLoading: (loading: boolean) => void;
  setRateLimit: (remaining: number, resetAt: number | null) => void;
  setError: (error: string | null) => void;
  clearMessages: () => void;
}

export const useChatStore = create<ChatState>()(
  persist(
    (set) => ({
      messages: [],
      isPanelOpen: false,
      isLoading: false,
      remaining: null,
      resetAt: null,
      error: null,

      togglePanel: () => set((s) => ({ isPanelOpen: !s.isPanelOpen })),
      openPanel: () => set({ isPanelOpen: true }),
      closePanel: () => set({ isPanelOpen: false }),

      addMessage: (role, content) =>
        set((s) => ({
          messages: [
            ...s.messages,
            {
              id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
              role,
              content,
              timestamp: Date.now(),
            },
          ],
          error: null,
        })),

      setLoading: (loading) => set({ isLoading: loading }),

      setRateLimit: (remaining, resetAt) => set({ remaining, resetAt }),

      setError: (error) => set({ error }),

      clearMessages: () => set({ messages: [], error: null }),
    }),
    {
      name: "buffalo-chat-store",
      partialize: (state) => ({
        messages: state.messages.slice(-20), // Keep last 20 messages
      }),
    },
  ),
);
