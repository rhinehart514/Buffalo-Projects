"use client";

import {
  IconMessageCircle,
  IconSearch,
  IconSend,
  IconPaperclip,
  IconVideo,
  IconDots,
  IconEdit,
} from "@tabler/icons-react";
import { m } from "framer-motion";
import {
  useState,
  useRef,
  useEffect,
  useCallback,
  type FormEvent,
} from "react";

import { useConversations, useThread } from "@/hooks/useMessages";
import { SPRING } from "@/lib/animations";
import { useAuthStore } from "@/stores/authStore";
import type { Conversation } from "@/types/accelerator";

function formatTime(iso: string): string {
  const date = new Date(iso);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMin = Math.floor(diffMs / 60_000);
  if (diffMin < 1) {
    return "now";
  }
  if (diffMin < 60) {
    return `${diffMin}m`;
  }
  const diffH = Math.floor(diffMin / 60);
  if (diffH < 24) {
    return `${diffH}h`;
  }
  const diffD = Math.floor(diffH / 24);
  if (diffD < 7) {
    return `${diffD}d`;
  }
  return `${Math.floor(diffD / 7)}w`;
}

function formatMessageTime(iso: string): string {
  return new Date(iso).toLocaleTimeString([], {
    hour: "numeric",
    minute: "2-digit",
  });
}

function ConversationItem({
  conversation,
  isActive,
  currentUserId,
  onClick,
}: {
  conversation: Conversation;
  isActive: boolean;
  currentUserId: string;
  onClick: () => void;
}) {
  const otherName = conversation.lastMessage?.senderName ?? "New conversation";
  const unread = conversation.unreadCounts[currentUserId] ?? 0;
  const initial = otherName.charAt(0).toUpperCase();

  return (
    <button
      onClick={onClick}
      className={`flex w-full items-start gap-3 px-5 py-3.5 text-left transition-colors cursor-pointer ${
        isActive ? "bg-primary/[0.08]" : "hover:bg-foreground/[0.04]"
      }`}
    >
      <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-primary/15 text-sm font-medium text-primary">
        {initial}
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex items-center justify-between">
          <span
            className={`text-sm truncate ${
              unread > 0
                ? "font-semibold text-foreground"
                : "font-medium text-foreground"
            }`}
          >
            {otherName}
          </span>
          <span
            className={`text-[11px] flex-shrink-0 ${
              unread > 0 ? "text-primary font-medium" : "text-muted-foreground"
            }`}
          >
            {conversation.lastMessage
              ? formatTime(conversation.lastMessage.createdAt)
              : ""}
          </span>
        </div>
        <p className="truncate text-xs text-muted-foreground">
          {conversation.lastMessage?.text ?? "Start a conversation"}
        </p>
      </div>
      {unread > 0 && (
        <div className="mt-1 flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-full bg-primary text-[10px] font-semibold text-primary-foreground">
          {unread}
        </div>
      )}
    </button>
  );
}

function EmptyThread() {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-3 text-center">
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-primary/10">
        <IconMessageCircle size={28} className="text-primary" stroke={1.5} />
      </div>
      <div>
        <p className="text-sm font-medium text-foreground">Your messages</p>
        <p className="mt-1 text-xs text-muted-foreground">
          Select a conversation to start chatting
        </p>
      </div>
    </div>
  );
}

function EmptyConversations() {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-2 px-6 text-center">
      <IconMessageCircle
        size={32}
        className="text-muted-foreground/50"
        stroke={1.5}
      />
      <p className="text-xs text-muted-foreground">
        No conversations yet. Messages from builders, mentors, and employers
        will appear here.
      </p>
    </div>
  );
}

export function MessagesScreen() {
  const { user } = useAuthStore();
  const { conversations, loading: convosLoading } = useConversations();
  const [activeConvoId, setActiveConvoId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [messageInput, setMessageInput] = useState("");
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const activeConvo = conversations.find((c) => c.id === activeConvoId);
  const { messages, sendMessage } = useThread(activeConvoId);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const handleSend = useCallback(
    async (e: FormEvent) => {
      e.preventDefault();
      if (!messageInput.trim() || !activeConvo) {
        return;
      }
      const text = messageInput;
      setMessageInput("");
      await sendMessage(text, activeConvo.participantIds);
    },
    [messageInput, activeConvo, sendMessage],
  );

  const filteredConversations = searchQuery
    ? conversations.filter((c) =>
        c.lastMessage?.senderName
          .toLowerCase()
          .includes(searchQuery.toLowerCase()),
      )
    : conversations;

  return (
    <m.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={SPRING.butter}
      className="flex h-[calc(100dvh-1px)] w-full"
    >
      {/* Conversation List */}
      <div className="flex w-[360px] flex-shrink-0 flex-col border-r border-border/40">
        {/* Header */}
        <div className="flex h-16 items-center justify-between border-b border-border/40 px-5">
          <h2 className="text-base font-semibold text-foreground">Messages</h2>
          <button className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-foreground/[0.06] hover:text-foreground cursor-pointer">
            <IconEdit size={18} stroke={1.5} />
          </button>
        </div>

        {/* Search */}
        <div className="flex items-center gap-2 border-b border-border/40 px-5 py-2.5">
          <IconSearch
            size={16}
            className="flex-shrink-0 text-muted-foreground"
            stroke={1.5}
          />
          <input
            type="text"
            placeholder="Search conversations..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-transparent text-sm text-foreground placeholder:text-muted-foreground outline-none"
          />
        </div>

        {/* Conversations */}
        <div className="flex-1 overflow-y-auto">
          {convosLoading ? (
            <div className="flex items-center justify-center py-12">
              <div className="h-5 w-5 animate-spin rounded-full border-2 border-primary border-t-transparent" />
            </div>
          ) : filteredConversations.length === 0 ? (
            <EmptyConversations />
          ) : (
            filteredConversations.map((convo) => (
              <ConversationItem
                key={convo.id}
                conversation={convo}
                isActive={convo.id === activeConvoId}
                currentUserId={user?.uid ?? ""}
                onClick={() => setActiveConvoId(convo.id)}
              />
            ))
          )}
        </div>
      </div>

      {/* Thread */}
      <div className="flex flex-1 flex-col">
        {!activeConvoId ? (
          <EmptyThread />
        ) : (
          <>
            {/* Thread Header */}
            <div className="flex h-16 items-center justify-between border-b border-border/40 px-7">
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-full bg-primary/15 text-sm font-medium text-primary">
                  {activeConvo?.lastMessage?.senderName?.charAt(0) ?? "?"}
                </div>
                <div>
                  <p className="text-sm font-semibold text-foreground">
                    {activeConvo?.lastMessage?.senderName ?? "Conversation"}
                  </p>
                  <div className="flex items-center gap-1.5">
                    <div className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                    <span className="text-[11px] text-muted-foreground">
                      Online
                    </span>
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <button className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-foreground/[0.06] cursor-pointer">
                  <IconVideo size={18} stroke={1.5} />
                </button>
                <button className="flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-foreground/[0.06] cursor-pointer">
                  <IconDots size={18} stroke={1.5} />
                </button>
              </div>
            </div>

            {/* Messages */}
            <div className="flex-1 overflow-y-auto px-7 py-6">
              <div className="flex flex-col gap-5">
                {messages.map((msg) => {
                  const isMine = msg.senderId === user?.uid;
                  return (
                    <div
                      key={msg.id}
                      className={`flex gap-2.5 ${isMine ? "justify-end" : ""}`}
                    >
                      {!isMine && (
                        <div className="flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-full bg-primary/15 text-[10px] font-medium text-primary">
                          {msg.senderName.charAt(0)}
                        </div>
                      )}
                      <div
                        className={`max-w-[420px] rounded-2xl px-4 py-3 ${
                          isMine
                            ? "rounded-br-sm bg-primary text-primary-foreground"
                            : "rounded-bl-sm bg-muted/60"
                        }`}
                      >
                        <p className="text-sm leading-relaxed">{msg.text}</p>
                        <p
                          className={`mt-1.5 text-[10px] ${
                            isMine
                              ? "text-primary-foreground/60"
                              : "text-muted-foreground"
                          }`}
                        >
                          {formatMessageTime(msg.createdAt)}
                        </p>
                      </div>
                    </div>
                  );
                })}
                <div ref={messagesEndRef} />
              </div>
            </div>

            {/* Compose */}
            <form
              onSubmit={(e) => void handleSend(e)}
              className="flex items-center gap-3 border-t border-border/40 px-7 py-4"
            >
              <button
                type="button"
                className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-foreground/[0.06] cursor-pointer"
              >
                <IconPaperclip size={18} stroke={1.5} />
              </button>
              <div className="flex flex-1 items-center rounded-xl bg-muted/40 px-4 py-2.5">
                <input
                  type="text"
                  value={messageInput}
                  onChange={(e) => setMessageInput(e.target.value)}
                  placeholder="Type a message..."
                  className="w-full bg-transparent text-sm text-foreground placeholder:text-muted-foreground outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={!messageInput.trim()}
                className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground transition-opacity disabled:opacity-40 cursor-pointer"
              >
                <IconSend size={18} stroke={1.5} />
              </button>
            </form>
          </>
        )}
      </div>
    </m.div>
  );
}
