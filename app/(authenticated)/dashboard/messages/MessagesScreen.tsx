"use client";

import {
  IconDotsVertical,
  IconPaperclip,
  IconPencilPlus,
  IconSearch,
  IconSend,
  IconVideo,
} from "@tabler/icons-react";
import { m } from "framer-motion";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";

import { useConversations, useThread } from "@/hooks/useMessages";
import { useAuthStore } from "@/stores/authStore";
import type { Conversation, Message } from "@/types/accelerator";

// ── Helpers ─────────────────────────────────────────────────────────

const AVATAR_PALETTE = [
  "#3B82F6",
  "#14182440",
  "#F59E0B1A",
  "#5CB85C1A",
  "#E85D5D1A",
  "#A78BFA1A",
];

function avatarColorForId(id: string): string {
  let hash = 0;
  for (let i = 0; i < id.length; i += 1) {
    hash = (hash * 31 + id.charCodeAt(i)) >>> 0;
  }
  return AVATAR_PALETTE[hash % AVATAR_PALETTE.length]!;
}

function relativeTime(iso: string | undefined): string {
  if (!iso) {
    return "";
  }
  const diff = Date.now() - new Date(iso).getTime();
  if (diff < 60_000) {
    return "now";
  }
  if (diff < 3_600_000) {
    return `${Math.floor(diff / 60_000)}m`;
  }
  if (diff < 86_400_000) {
    return `${Math.floor(diff / 3_600_000)}h`;
  }
  if (diff < 7 * 86_400_000) {
    return `${Math.floor(diff / 86_400_000)}d`;
  }
  return `${Math.floor(diff / (7 * 86_400_000))}w`;
}

function messageTime(iso: string): string {
  const d = new Date(iso);
  const h = d.getHours();
  const m = d.getMinutes();
  const ampm = h >= 12 ? "PM" : "AM";
  return `${h % 12 || 12}:${m.toString().padStart(2, "0")} ${ampm}`;
}

function getOtherName(
  convo: Conversation,
  currentUid: string | undefined,
): string {
  if (convo.lastMessage) {
    if (convo.lastMessage.senderId !== currentUid) {
      return convo.lastMessage.senderName;
    }
  }
  const otherId = convo.participantIds.find((id) => id !== currentUid);
  if (!otherId) {
    return "Conversation";
  }
  return `@${otherId.slice(0, 8)}`;
}

// ── Demo Data (shown only when no Firestore conversations) ──────────

interface DemoConvo {
  id: string;
  name: string;
  preview: string;
  time: string;
  unread: boolean;
  color: string;
}

const DEMO_CONVOS: DemoConvo[] = [
  {
    id: "d1",
    name: "Sarah Kim",
    preview:
      "Hey! Saw your Forecast Agent demo — really impressed with the ML pipeline...",
    time: "2m",
    unread: true,
    color: "#3B82F6",
  },
  {
    id: "d2",
    name: "James Chen",
    preview:
      "Would love to connect about the data pipeline role. Your GitHub activity is...",
    time: "1h",
    unread: false,
    color: "#14182440",
  },
  {
    id: "d3",
    name: "Prof. Rivera",
    preview:
      "Great work at the hackathon! Let's discuss the CS research assistantship...",
    time: "3d",
    unread: false,
    color: "#F59E0B1A",
  },
  {
    id: "d4",
    name: "Acme Corp HR",
    preview:
      "Thanks for applying. We'd like to schedule a technical screen for the...",
    time: "1w",
    unread: false,
    color: "#5CB85C1A",
  },
  {
    id: "d5",
    name: "Alex Torres",
    preview:
      "Down to collab on the campus connect feature? I've got some design...",
    time: "2w",
    unread: false,
    color: "#E85D5D1A",
  },
];

interface DemoMsg {
  id: string;
  text: string;
  mine: boolean;
  time: string;
}

const DEMO_MESSAGES: DemoMsg[] = [
  {
    id: "m1",
    text: "Hey! Saw your Forecast Agent demo at the showcase last week — really impressed with the ML pipeline. How did you handle the real-time data ingestion?",
    mine: false,
    time: "2:15 PM",
  },
  {
    id: "m2",
    text: "Thanks Sarah! Used Kafka for streaming + a custom aggregation layer. The tricky part was handling out-of-order events — ended up with a windowed approach.",
    mine: true,
    time: "2:18 PM",
  },
  {
    id: "m3",
    text: "That's clever. I've been building something similar for my capstone project. Would you be open to pairing on it sometime? I think we could learn a lot from each other.",
    mine: false,
    time: "2:22 PM",
  },
  {
    id: "m4",
    text: "Absolutely! Let's set up a time. Thursday afternoon work?",
    mine: true,
    time: "Just now",
  },
];

// ── Conversation Row ────────────────────────────────────────────────

function ConversationRow({
  active,
  name,
  preview,
  time,
  unread,
  color,
  onClick,
}: {
  active: boolean;
  name: string;
  preview: string;
  time: string;
  unread: boolean;
  color: string;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      className={`flex items-start gap-3 w-full text-left px-6 py-3.5 transition-colors ${
        active ? "bg-[#3B82F610]" : "hover:bg-[#FFFFFF06]"
      }`}
    >
      <div
        className="w-10 h-10 rounded-full shrink-0"
        style={{ background: color }}
      />
      <div className="flex-1 min-w-0 flex flex-col gap-1">
        <div className="flex items-center justify-between gap-2">
          <p className="text-sm font-semibold text-[#EAEDF3] truncate">
            {name}
          </p>
          <span
            className={`text-[11px] shrink-0 ${
              unread ? "text-[#3B82F6] font-medium" : "text-[#5C6078]"
            }`}
          >
            {time}
          </span>
        </div>
        <p
          className={`text-xs truncate ${
            unread ? "text-[#8B8FA5]" : "text-[#5C6078]"
          }`}
        >
          {preview}
        </p>
      </div>
    </button>
  );
}

// ── Message Bubble ──────────────────────────────────────────────────

function MessageBubble({
  text,
  time,
  mine,
  showAvatar,
  avatarColor,
}: {
  text: string;
  time: string;
  mine: boolean;
  showAvatar: boolean;
  avatarColor: string;
}) {
  if (mine) {
    return (
      <div className="flex justify-end">
        <div className="max-w-[380px] px-4 py-3 rounded-[16px] rounded-br-[4px] bg-[#3B82F6]">
          <p className="text-sm text-white leading-[1.5]">{text}</p>
          <p className="text-[10px] text-white/60 mt-1">{time}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex items-end gap-2.5">
      {showAvatar ? (
        <div
          className="w-7 h-7 rounded-full shrink-0"
          style={{ background: avatarColor }}
        />
      ) : (
        <div className="w-7 shrink-0" />
      )}
      <div className="max-w-[420px] px-4 py-3 rounded-[16px] rounded-bl-[4px] bg-[#14182440]">
        <p className="text-sm text-[#EAEDF3] leading-[1.5]">{text}</p>
        <p className="text-[10px] text-[#5C6078] mt-1">{time}</p>
      </div>
    </div>
  );
}

// ── Main Screen ─────────────────────────────────────────────────────

export function MessagesScreen() {
  const { user } = useAuthStore();
  const { conversations, loading: convosLoading } = useConversations();
  const [activeConvoId, setActiveConvoId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [messageInput, setMessageInput] = useState("");
  const [sending, setSending] = useState(false);
  const [activeDemoId, setActiveDemoId] = useState("d1");

  const {
    messages,
    loading: threadLoading,
    sendMessage,
  } = useThread(activeConvoId);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Auto-select first conversation
  useEffect(() => {
    if (!activeConvoId && conversations.length > 0) {
      setActiveConvoId(conversations[0]!.id);
    }
  }, [conversations, activeConvoId]);

  // Auto-scroll on new messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  const activeConvo = useMemo(
    () => conversations.find((c) => c.id === activeConvoId) ?? null,
    [conversations, activeConvoId],
  );

  const filteredConvos = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) {
      return conversations;
    }
    return conversations.filter((c) => {
      const name = getOtherName(c, user?.uid).toLowerCase();
      const preview = c.lastMessage?.text.toLowerCase() ?? "";
      return name.includes(q) || preview.includes(q);
    });
  }, [conversations, searchQuery, user?.uid]);

  const hasConvos = conversations.length > 0;

  const handleSend = async () => {
    const text = messageInput.trim();
    if (!text || !activeConvo || !user?.uid || sending) {
      return;
    }
    setSending(true);
    try {
      await sendMessage(text, activeConvo.participantIds);
      setMessageInput("");
    } catch {
      toast.error("Failed to send message.");
    } finally {
      setSending(false);
    }
  };

  const handleDemoSend = () => {
    if (!messageInput.trim()) {
      return;
    }
    toast.success("Message sent");
    setMessageInput("");
  };

  // ── Render ──

  const activeDemo =
    DEMO_CONVOS.find((c) => c.id === activeDemoId) ?? DEMO_CONVOS[0]!;
  const threadName = hasConvos
    ? activeConvo
      ? getOtherName(activeConvo, user?.uid)
      : "Select a conversation"
    : activeDemo.name;
  const threadAvatarColor = hasConvos
    ? activeConvo
      ? avatarColorForId(
          activeConvo.participantIds.find((id) => id !== user?.uid) ??
            activeConvo.id,
        )
      : "#14182440"
    : activeDemo.color;

  return (
    <div className="h-screen relative overflow-hidden">
      {/* Background */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            "linear-gradient(160deg, #0E1322 0%, #080B14 50%, #0C1020 100%)",
        }}
      />

      {/* Content (sidebar-offset) */}
      <div className="relative z-10 h-full pl-24 flex">
        {/* Conversations Panel */}
        <div className="w-[360px] shrink-0 border-r border-[#FFFFFF0A] flex flex-col">
          {/* Header */}
          <div className="flex items-center justify-between h-16 px-6 border-b border-[#FFFFFF0A]">
            <h2 className="text-base font-semibold text-[#EAEDF3] font-[family-name:var(--font-geist)]">
              Messages
            </h2>
            <button className="text-[#5C6078] hover:text-[#8B8FA5] transition-colors">
              <IconPencilPlus size={20} />
            </button>
          </div>

          {/* Search */}
          <div className="flex items-center gap-2 px-6 py-3">
            <IconSearch size={16} className="text-[#5C6078]" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search conversations..."
              className="flex-1 bg-transparent text-[13px] text-[#EAEDF3] placeholder:text-[#5C6078] outline-none"
            />
          </div>

          {/* Convo list */}
          <div className="flex-1 overflow-y-auto">
            {convosLoading ? (
              <div className="p-6 space-y-3">
                {[1, 2, 3, 4].map((i) => (
                  <div
                    key={i}
                    className="h-14 rounded-xl animate-pulse bg-[#FFFFFF06]"
                  />
                ))}
              </div>
            ) : hasConvos ? (
              filteredConvos.map((convo) => {
                const otherId =
                  convo.participantIds.find((id) => id !== user?.uid) ??
                  convo.id;
                const unread = (convo.unreadCounts[user?.uid ?? ""] ?? 0) > 0;
                return (
                  <ConversationRow
                    key={convo.id}
                    active={convo.id === activeConvoId}
                    name={getOtherName(convo, user?.uid)}
                    preview={convo.lastMessage?.text ?? "No messages yet"}
                    time={relativeTime(
                      convo.lastMessage?.createdAt ?? convo.updatedAt,
                    )}
                    unread={unread}
                    color={avatarColorForId(otherId)}
                    onClick={() => setActiveConvoId(convo.id)}
                  />
                );
              })
            ) : (
              DEMO_CONVOS.filter((c) => {
                const q = searchQuery.trim().toLowerCase();
                if (!q) {
                  return true;
                }
                return (
                  c.name.toLowerCase().includes(q) ||
                  c.preview.toLowerCase().includes(q)
                );
              }).map((convo) => (
                <ConversationRow
                  key={convo.id}
                  active={convo.id === activeDemoId}
                  name={convo.name}
                  preview={convo.preview}
                  time={convo.time}
                  unread={convo.unread}
                  color={convo.color}
                  onClick={() => setActiveDemoId(convo.id)}
                />
              ))
            )}
          </div>
        </div>

        {/* Thread Panel */}
        <div className="flex-1 flex flex-col min-w-0">
          {/* Thread header */}
          <div className="flex items-center justify-between h-16 px-7 border-b border-[#FFFFFF0A]">
            <div className="flex items-center gap-3">
              <div
                className="w-9 h-9 rounded-full shrink-0"
                style={{ background: threadAvatarColor }}
              />
              <div className="flex flex-col gap-0.5">
                <p className="text-[15px] font-semibold text-[#EAEDF3] font-[family-name:var(--font-geist)]">
                  {threadName}
                </p>
                <div className="flex items-center gap-1.5">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#5CB85C]" />
                  <span className="text-[11px] text-[#5C6078]">
                    Online · Cohort 11 Builder
                  </span>
                </div>
              </div>
            </div>
            <div className="flex items-center gap-4">
              <button className="text-[#5C6078] hover:text-[#8B8FA5] transition-colors">
                <IconVideo size={20} />
              </button>
              <button className="text-[#5C6078] hover:text-[#8B8FA5] transition-colors">
                <IconDotsVertical size={20} />
              </button>
            </div>
          </div>

          {/* Message area */}
          <div className="flex-1 overflow-y-auto flex flex-col justify-end px-7 py-6 gap-5">
            {hasConvos ? (
              threadLoading ? (
                <div className="flex items-center justify-center h-full">
                  <p className="text-sm text-[#5C6078]">Loading messages...</p>
                </div>
              ) : messages.length === 0 ? (
                <div className="flex items-center justify-center h-full">
                  <p className="text-sm text-[#5C6078]">
                    No messages yet. Say hello.
                  </p>
                </div>
              ) : (
                messages.map((msg: Message, i) => {
                  const mine = msg.senderId === user?.uid;
                  const prev = messages[i - 1];
                  const showAvatar =
                    !mine && (!prev || prev.senderId !== msg.senderId);
                  return (
                    <m.div
                      key={msg.id}
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: Math.min(i * 0.03, 0.2) }}
                    >
                      <MessageBubble
                        text={msg.text}
                        time={messageTime(msg.createdAt)}
                        mine={mine}
                        showAvatar={showAvatar}
                        avatarColor={avatarColorForId(msg.senderId)}
                      />
                    </m.div>
                  );
                })
              )
            ) : (
              DEMO_MESSAGES.map((msg, i) => {
                const prev = DEMO_MESSAGES[i - 1];
                const showAvatar = !msg.mine && (!prev || prev.mine);
                return (
                  <m.div
                    key={msg.id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: i * 0.05 }}
                  >
                    <MessageBubble
                      text={msg.text}
                      time={msg.time}
                      mine={msg.mine}
                      showAvatar={showAvatar}
                      avatarColor={activeDemo.color}
                    />
                  </m.div>
                );
              })
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Compose bar */}
          <div className="flex items-center gap-3 px-7 py-4 border-t border-[#FFFFFF0A]">
            <button className="text-[#5C6078] hover:text-[#8B8FA5] transition-colors">
              <IconPaperclip size={20} />
            </button>
            <div className="flex-1 flex items-center rounded-xl bg-[#14182440] px-4 py-3">
              <input
                type="text"
                value={messageInput}
                onChange={(e) => setMessageInput(e.target.value)}
                placeholder="Type a message..."
                className="flex-1 bg-transparent text-sm text-[#EAEDF3] placeholder:text-[#5C6078] outline-none"
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    if (hasConvos) {
                      void handleSend();
                    } else {
                      handleDemoSend();
                    }
                  }
                }}
              />
            </div>
            <button
              onClick={() => {
                if (hasConvos) {
                  void handleSend();
                } else {
                  handleDemoSend();
                }
              }}
              disabled={!messageInput.trim() || sending}
              className="w-10 h-10 rounded-[10px] bg-[#3B82F6] flex items-center justify-center text-white disabled:opacity-30 transition-opacity shrink-0"
            >
              <IconSend size={18} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
