"use client";

import { useCallback, useEffect, useState } from "react";

import { messagingService } from "@/services/messagingService";
import { useAuthStore } from "@/stores/authStore";
import type { Conversation, Message } from "@/types/accelerator";

export function useConversations() {
  const { user } = useAuthStore();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user?.uid) {
      setConversations([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    const unsubscribe = messagingService.subscribeToConversations(
      user.uid,
      (convos) => {
        setConversations(convos);
        setLoading(false);
      },
    );

    return unsubscribe;
  }, [user?.uid]);

  const totalUnread = conversations.reduce(
    (sum, c) => sum + (c.unreadCounts[user?.uid ?? ""] ?? 0),
    0,
  );

  return { conversations, loading, totalUnread };
}

export function useThread(conversationId: string | null) {
  const { user } = useAuthStore();
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!conversationId) {
      setMessages([]);
      return;
    }

    setLoading(true);
    const unsubscribe = messagingService.subscribeToMessages(
      conversationId,
      (msgs) => {
        setMessages(msgs);
        setLoading(false);
      },
    );

    return unsubscribe;
  }, [conversationId]);

  useEffect(() => {
    if (conversationId && user?.uid) {
      void messagingService.markConversationRead(conversationId, user.uid);
    }
  }, [conversationId, user?.uid]);

  const sendMessage = useCallback(
    async (text: string, participantIds: string[]) => {
      if (!conversationId || !user?.uid) {
        return;
      }
      const name = user.displayName || user.email?.split("@")[0] || "Unknown";
      await messagingService.sendMessage(
        conversationId,
        user.uid,
        name,
        text,
        participantIds,
      );
    },
    [conversationId, user],
  );

  return { messages, loading, sendMessage };
}
