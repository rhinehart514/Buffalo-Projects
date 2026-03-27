/**
 * AIChatWidget - AI-powered support chat
 *
 * Fixed position bottom-right widget. Authenticated users can ask questions,
 * request features, and flag issues. Powered by Gemini, rate limited to 3/hr.
 */

"use client";

import { AnimatePresence, m } from "framer-motion";
import { MessageCircle, Send, X, Trash2, Loader2 } from "lucide-react";
import React, { useEffect, useRef, useState, useCallback } from "react";

import { Button } from "@/components/ui-next/Button";
import { ANIMATIONS } from "@/lib/animations";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/stores/authStore";
import { useChatStore, type ChatMessage } from "@/stores/chatStore";

export function AIChatWidget() {
  const user = useAuthStore((s) => s.user);
  const {
    messages,
    isPanelOpen,
    isLoading,
    remaining,
    resetAt,
    error,
    togglePanel,
    closePanel,
    addMessage,
    setLoading,
    setRateLimit,
    setError,
    clearMessages,
  } = useChatStore();

  const [input, setInput] = useState("");
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  // Auto-scroll to bottom when messages change
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isLoading]);

  // Focus input when panel opens
  useEffect(() => {
    if (isPanelOpen) {
      setTimeout(() => inputRef.current?.focus(), 200);
    }
  }, [isPanelOpen]);

  // Fetch rate limit status on panel open
  useEffect(() => {
    if (!isPanelOpen || !user) {
      return;
    }

    const fetchStatus = async () => {
      try {
        const { getAuth } = await import("firebase/auth");
        const currentUser = getAuth().currentUser;
        if (!currentUser) {
          return;
        }

        const token = await currentUser.getIdToken();
        const res = await fetch("/api/ai/chat", {
          headers: { Authorization: `Bearer ${token}` },
        });

        if (res.ok) {
          const data = (await res.json()) as {
            remaining: number;
            resetAt: number | null;
          };
          setRateLimit(data.remaining, data.resetAt);
        }
      } catch (_err) {
        // Silent fail — rate limit will show on next send
      }
    };

    void fetchStatus();
  }, [isPanelOpen, user, setRateLimit]);

  const sendMessage = useCallback(async () => {
    const trimmed = input.trim();
    if (!trimmed || isLoading) {
      return;
    }

    setInput("");
    addMessage("user", trimmed);
    setLoading(true);
    setError(null);

    try {
      const { getAuth } = await import("firebase/auth");
      const currentUser = getAuth().currentUser;
      if (!currentUser) {
        setError("You need to sign in to use AI Chat.");
        setLoading(false);
        return;
      }

      const token = await currentUser.getIdToken();

      // Build history from recent messages (last 6 for context)
      const history = messages.slice(-6).map((m) => ({
        role: m.role,
        content: m.content,
      }));

      const res = await fetch("/api/ai/chat", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ message: trimmed, history }),
      });

      const data = (await res.json()) as {
        text?: string;
        error?: string;
        remaining?: number;
        resetAt?: number | null;
      };

      if (!res.ok) {
        setError(data.error ?? "Something went wrong.");
        setLoading(false);
        if (data.remaining !== undefined) {
          setRateLimit(data.remaining, data.resetAt ?? null);
        }
        return;
      }

      addMessage("assistant", data.text ?? "No response received.");
      if (data.remaining !== undefined) {
        setRateLimit(data.remaining, data.resetAt ?? null);
      }
    } catch (err) {
      console.error("Failed to operation:", err);
      setError("Network error. Please check your connection.");
    } finally {
      setLoading(false);
    }
  }, [
    input,
    isLoading,
    messages,
    addMessage,
    setLoading,
    setError,
    setRateLimit,
  ]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void sendMessage();
    }
  };

  // Don't render at all if not signed in
  if (!user) {
    return null;
  }

  const isRateLimited = remaining !== null && remaining <= 0;

  const formatResetTime = () => {
    if (!resetAt) {
      return "";
    }
    const mins = Math.max(1, Math.ceil((resetAt - Date.now()) / 60000));
    return `${mins} min`;
  };

  return (
    <>
      {/* Fixed bottom-right button */}
      <m.div
        className="fixed bottom-6 right-6 z-50"
        initial={{ scale: 0, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ ...ANIMATIONS.transition.smooth, delay: 0.5 }}
      >
        <Button
          variant="secondary"
          size="icon-lg"
          onClick={togglePanel}
          className="relative shadow-lg bg-zinc-900 hover:bg-zinc-800 border border-zinc-700/50 text-white"
          aria-label="Open AI Chat"
        >
          <MessageCircle className="h-5 w-5 text-white/85" />
        </Button>
      </m.div>

      {/* Chat panel */}
      <AnimatePresence>
        {isPanelOpen && (
          <>
            {/* Backdrop */}
            <m.div
              className="fixed inset-0 z-40 bg-black/50 backdrop-blur-sm"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={closePanel}
            />

            {/* Panel */}
            <m.div
              className="fixed bottom-6 right-6 z-50 w-[420px] max-h-[600px] flex flex-col rounded-lg border border-white/10 bg-black/95 shadow-2xl backdrop-blur-xl"
              initial={{ scale: 0.9, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0, y: 20 }}
              transition={ANIMATIONS.transition.smooth}
            >
              {/* Header */}
              <div className="flex items-center justify-between border-b border-white/10 p-4">
                <div>
                  <h2 className="text-lg font-semibold text-white">AI Chat</h2>
                  <p className="text-xs text-white/50">
                    Ask questions, flag issues, request features
                  </p>
                </div>
                <div className="flex items-center gap-1">
                  {messages.length > 0 && (
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      onClick={clearMessages}
                      aria-label="Clear chat"
                      className="text-white/50 hover:text-white/80"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  )}
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    onClick={closePanel}
                    aria-label="Close chat"
                    className="text-white/80 hover:text-white"
                  >
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              </div>

              {/* Messages area */}
              <div className="flex-1 overflow-y-auto p-4 space-y-3 min-h-[200px] max-h-[380px]">
                {messages.length === 0 && !isLoading && (
                  <div className="text-center py-8 space-y-3">
                    <MessageCircle className="h-8 w-8 text-white/20 mx-auto" />
                    <div className="space-y-1">
                      <p className="text-sm text-white/60">How can we help?</p>
                      <p className="text-xs text-white/40">
                        Ask about the platform, report bugs, or request
                        features.
                      </p>
                    </div>
                    <div className="flex flex-wrap justify-center gap-2 pt-2">
                      {[
                        "How does the cohort work?",
                        "I found a bug",
                        "Feature request",
                      ].map((prompt) => (
                        <button
                          key={prompt}
                          onClick={() => {
                            setInput(prompt);
                            inputRef.current?.focus();
                          }}
                          className="text-xs px-3 py-1.5 rounded-full border border-white/10 text-white/60 hover:text-white hover:border-white/20 transition-colors"
                        >
                          {prompt}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {messages.map((msg) => (
                  <MessageBubble key={msg.id} message={msg} />
                ))}

                {isLoading && (
                  <div className="flex items-center gap-2 text-white/50 text-sm pl-1">
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    <span>Thinking...</span>
                  </div>
                )}

                {error && (
                  <div className="text-sm text-red-400/90 bg-red-500/10 rounded-lg px-3 py-2 border border-red-500/20">
                    {error}
                  </div>
                )}

                <div ref={messagesEndRef} />
              </div>

              {/* Input area */}
              <div className="border-t border-white/10 p-3 space-y-2">
                <div className="flex gap-2">
                  <textarea
                    ref={inputRef}
                    value={input}
                    onChange={(e) => setInput(e.target.value)}
                    onKeyDown={handleKeyDown}
                    placeholder={
                      isRateLimited
                        ? `Limit reached. Resets in ${formatResetTime()}`
                        : "Type a message..."
                    }
                    disabled={isLoading || isRateLimited}
                    rows={1}
                    maxLength={1000}
                    className={cn(
                      "flex-1 resize-none rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm text-white placeholder:text-white/30 focus:outline-none focus:border-white/20 transition-colors",
                      (isLoading || isRateLimited) &&
                        "opacity-50 cursor-not-allowed",
                    )}
                  />
                  <Button
                    variant="secondary"
                    size="icon-sm"
                    onClick={() => void sendMessage()}
                    disabled={!input.trim() || isLoading || isRateLimited}
                    className="bg-blue-600 hover:bg-blue-500 border-0 text-white disabled:opacity-30 disabled:cursor-not-allowed self-end"
                    aria-label="Send message"
                  >
                    <Send className="h-3.5 w-3.5" />
                  </Button>
                </div>

                {/* Rate limit indicator */}
                <div className="flex items-center justify-between text-[10px] text-white/30 px-1">
                  <span>
                    {remaining !== null
                      ? `${remaining}/3 messages remaining this hour`
                      : "3 messages per hour"}
                  </span>
                  <span>Powered by Gemini</span>
                </div>
              </div>
            </m.div>
          </>
        )}
      </AnimatePresence>
    </>
  );
}

function MessageBubble({ message }: { message: ChatMessage }) {
  const isUser = message.role === "user";

  return (
    <div className={cn("flex", isUser ? "justify-end" : "justify-start")}>
      <div
        className={cn(
          "max-w-[85%] rounded-lg px-3 py-2 text-sm leading-relaxed",
          isUser
            ? "bg-blue-600/90 text-white"
            : "bg-white/5 text-white/90 border border-white/10",
        )}
      >
        <p className="whitespace-pre-wrap break-words">{message.content}</p>
        <p
          className={cn(
            "text-[10px] mt-1",
            isUser ? "text-white/50" : "text-white/30",
          )}
        >
          {new Date(message.timestamp).toLocaleTimeString([], {
            hour: "numeric",
            minute: "2-digit",
          })}
        </p>
      </div>
    </div>
  );
}
