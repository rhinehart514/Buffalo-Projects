import {
  addDoc,
  collection,
  doc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  where,
  Timestamp,
  type FieldValue,
  increment,
  arrayUnion,
  setDoc,
} from "firebase/firestore";

import { db } from "@/services/firebase";
import type { Conversation, Message } from "@/types/accelerator";
import { logger } from "@/utils/logger";

const CONVERSATIONS = "conversations";
const MESSAGES = "messages";
const MAX_MESSAGES = 50;

const toIso = (
  value: Timestamp | FieldValue | null | undefined,
): string | undefined => {
  if (!value) {
    return undefined;
  }
  try {
    if (value instanceof Timestamp) {
      return value.toDate().toISOString();
    }
    const maybe = value as { toDate?: () => Date };
    if (typeof maybe.toDate === "function") {
      return maybe.toDate().toISOString();
    }
  } catch {
    // ignore
  }
  return undefined;
};

interface FirestoreConversation {
  participantIds: string[];
  lastMessage?: {
    text: string;
    senderId: string;
    senderName: string;
    createdAt: Timestamp | FieldValue;
  };
  unreadCounts: Record<string, number>;
  createdAt: Timestamp | FieldValue;
  updatedAt: Timestamp | FieldValue;
}

interface FirestoreMessage {
  conversationId: string;
  senderId: string;
  senderName: string;
  senderAvatarUrl?: string;
  text: string;
  createdAt: Timestamp | FieldValue;
  readBy: string[];
}

function mapConversation(
  id: string,
  data: FirestoreConversation,
): Conversation {
  return {
    id,
    participantIds: data.participantIds,
    lastMessage: data.lastMessage
      ? {
          text: data.lastMessage.text,
          senderId: data.lastMessage.senderId,
          senderName: data.lastMessage.senderName,
          createdAt:
            toIso(data.lastMessage.createdAt) ?? new Date().toISOString(),
        }
      : undefined,
    unreadCounts: data.unreadCounts ?? {},
    createdAt: toIso(data.createdAt) ?? new Date().toISOString(),
    updatedAt: toIso(data.updatedAt) ?? new Date().toISOString(),
  };
}

function mapMessage(id: string, data: FirestoreMessage): Message {
  return {
    id,
    conversationId: data.conversationId,
    senderId: data.senderId,
    senderName: data.senderName,
    senderAvatarUrl: data.senderAvatarUrl,
    text: data.text,
    createdAt: toIso(data.createdAt) ?? new Date().toISOString(),
    readBy: data.readBy ?? [],
  };
}

class MessagingService {
  private get firestore() {
    if (!db) {
      throw new Error("Firebase Firestore is not initialized");
    }
    return db;
  }

  subscribeToConversations(
    userId: string,
    listener: (conversations: Conversation[]) => void,
  ): () => void {
    const q = query(
      collection(this.firestore, CONVERSATIONS),
      where("participantIds", "array-contains", userId),
      orderBy("updatedAt", "desc"),
      limit(MAX_MESSAGES),
    );

    return onSnapshot(
      q,
      (snapshot) => {
        const conversations = snapshot.docs.map((d) =>
          mapConversation(d.id, d.data() as FirestoreConversation),
        );
        listener(conversations);
      },
      (error) => logger.error("Failed to subscribe to conversations", error),
    );
  }

  subscribeToMessages(
    conversationId: string,
    listener: (messages: Message[]) => void,
  ): () => void {
    const q = query(
      collection(this.firestore, CONVERSATIONS, conversationId, MESSAGES),
      orderBy("createdAt", "asc"),
      limit(100),
    );

    return onSnapshot(
      q,
      (snapshot) => {
        const messages = snapshot.docs.map((d) =>
          mapMessage(d.id, d.data() as FirestoreMessage),
        );
        listener(messages);
      },
      (error) => logger.error("Failed to subscribe to messages", error),
    );
  }

  async sendMessage(
    conversationId: string,
    senderId: string,
    senderName: string,
    text: string,
    participantIds: string[],
  ): Promise<void> {
    const trimmed = text.trim();
    if (!trimmed) {
      return;
    }

    try {
      await addDoc(
        collection(this.firestore, CONVERSATIONS, conversationId, MESSAGES),
        {
          conversationId,
          senderId,
          senderName,
          text: trimmed,
          createdAt: serverTimestamp(),
          readBy: [senderId],
        } satisfies Omit<FirestoreMessage, "senderAvatarUrl">,
      );

      const unreadUpdates: Record<string, FieldValue> = {};
      for (const pid of participantIds) {
        if (pid !== senderId) {
          unreadUpdates[`unreadCounts.${pid}`] = increment(1);
        }
      }

      await updateDoc(doc(this.firestore, CONVERSATIONS, conversationId), {
        lastMessage: {
          text: trimmed,
          senderId,
          senderName,
          createdAt: serverTimestamp(),
        },
        updatedAt: serverTimestamp(),
        ...unreadUpdates,
      });
    } catch (error) {
      logger.error("Failed to send message", error);
      throw error;
    }
  }

  async createConversation(
    participantIds: string[],
    senderId: string,
    senderName: string,
    initialMessage: string,
  ): Promise<string> {
    try {
      const existing = await getDocs(
        query(
          collection(this.firestore, CONVERSATIONS),
          where("participantIds", "==", participantIds.sort()),
          limit(1),
        ),
      );

      if (!existing.empty) {
        const convoId = existing.docs[0]!.id;
        await this.sendMessage(
          convoId,
          senderId,
          senderName,
          initialMessage,
          participantIds,
        );
        return convoId;
      }

      const convoRef = doc(collection(this.firestore, CONVERSATIONS));
      const unreadCounts: Record<string, number> = {};
      for (const pid of participantIds) {
        unreadCounts[pid] = pid === senderId ? 0 : 1;
      }

      await setDoc(convoRef, {
        participantIds: participantIds.sort(),
        unreadCounts,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
        lastMessage: {
          text: initialMessage.trim(),
          senderId,
          senderName,
          createdAt: serverTimestamp(),
        },
      } satisfies FirestoreConversation);

      await addDoc(
        collection(this.firestore, CONVERSATIONS, convoRef.id, MESSAGES),
        {
          conversationId: convoRef.id,
          senderId,
          senderName,
          text: initialMessage.trim(),
          createdAt: serverTimestamp(),
          readBy: [senderId],
        } satisfies Omit<FirestoreMessage, "senderAvatarUrl">,
      );

      return convoRef.id;
    } catch (error) {
      logger.error("Failed to create conversation", error);
      throw error;
    }
  }

  async markConversationRead(
    conversationId: string,
    userId: string,
  ): Promise<void> {
    try {
      await updateDoc(doc(this.firestore, CONVERSATIONS, conversationId), {
        [`unreadCounts.${userId}`]: 0,
      });

      const messagesSnapshot = await getDocs(
        query(
          collection(this.firestore, CONVERSATIONS, conversationId, MESSAGES),
          orderBy("createdAt", "desc"),
          limit(MAX_MESSAGES),
        ),
      );

      await Promise.all(
        messagesSnapshot.docs
          .filter(
            (d) => !(d.data() as FirestoreMessage).readBy?.includes(userId),
          )
          .map((d) => updateDoc(d.ref, { readBy: arrayUnion(userId) })),
      );
    } catch (error) {
      logger.error("Failed to mark conversation as read", error);
    }
  }
}

export const messagingService = new MessagingService();
