import { beforeEach, describe, expect, it } from "vitest";

import { useChatStore } from "@/stores/chatStore";

describe("chatStore", () => {
  beforeEach(() => {
    useChatStore.setState({
      messages: [],
      isPanelOpen: false,
      isLoading: false,
      remaining: null,
      resetAt: null,
      error: null,
    });
  });

  describe("initial state", () => {
    it("has empty messages", () => {
      expect(useChatStore.getState().messages).toEqual([]);
    });

    it("has panel closed", () => {
      expect(useChatStore.getState().isPanelOpen).toBe(false);
    });

    it("is not loading", () => {
      expect(useChatStore.getState().isLoading).toBe(false);
    });

    it("has no error", () => {
      expect(useChatStore.getState().error).toBeNull();
    });
  });

  describe("panel controls", () => {
    it("togglePanel opens when closed", () => {
      useChatStore.getState().togglePanel();
      expect(useChatStore.getState().isPanelOpen).toBe(true);
    });

    it("togglePanel closes when open", () => {
      useChatStore.setState({ isPanelOpen: true });
      useChatStore.getState().togglePanel();
      expect(useChatStore.getState().isPanelOpen).toBe(false);
    });

    it("openPanel sets isPanelOpen to true", () => {
      useChatStore.getState().openPanel();
      expect(useChatStore.getState().isPanelOpen).toBe(true);
    });

    it("closePanel sets isPanelOpen to false", () => {
      useChatStore.setState({ isPanelOpen: true });
      useChatStore.getState().closePanel();
      expect(useChatStore.getState().isPanelOpen).toBe(false);
    });
  });

  describe("addMessage", () => {
    it("adds a user message", () => {
      useChatStore.getState().addMessage("user", "Hello");
      const { messages } = useChatStore.getState();
      expect(messages).toHaveLength(1);
      expect(messages[0].role).toBe("user");
      expect(messages[0].content).toBe("Hello");
    });

    it("adds an assistant message", () => {
      useChatStore.getState().addMessage("assistant", "Hi there!");
      const { messages } = useChatStore.getState();
      expect(messages).toHaveLength(1);
      expect(messages[0].role).toBe("assistant");
    });

    it("clears error when adding a message", () => {
      useChatStore.setState({ error: "some error" });
      useChatStore.getState().addMessage("user", "test");
      expect(useChatStore.getState().error).toBeNull();
    });

    it("generates unique IDs", () => {
      useChatStore.getState().addMessage("user", "first");
      useChatStore.getState().addMessage("user", "second");
      const { messages } = useChatStore.getState();
      expect(messages[0].id).not.toBe(messages[1].id);
    });
  });

  describe("setLoading", () => {
    it("sets loading state", () => {
      useChatStore.getState().setLoading(true);
      expect(useChatStore.getState().isLoading).toBe(true);
    });
  });

  describe("setRateLimit", () => {
    it("sets remaining and resetAt", () => {
      useChatStore.getState().setRateLimit(2, 1234567890);
      expect(useChatStore.getState().remaining).toBe(2);
      expect(useChatStore.getState().resetAt).toBe(1234567890);
    });
  });

  describe("setError", () => {
    it("sets error message", () => {
      useChatStore.getState().setError("Rate limited");
      expect(useChatStore.getState().error).toBe("Rate limited");
    });

    it("clears error with null", () => {
      useChatStore.setState({ error: "something" });
      useChatStore.getState().setError(null);
      expect(useChatStore.getState().error).toBeNull();
    });
  });

  describe("clearMessages", () => {
    it("removes all messages", () => {
      useChatStore.getState().addMessage("user", "test");
      useChatStore.getState().addMessage("assistant", "response");
      useChatStore.getState().clearMessages();
      expect(useChatStore.getState().messages).toEqual([]);
    });

    it("also clears error", () => {
      useChatStore.setState({ error: "some error" });
      useChatStore.getState().clearMessages();
      expect(useChatStore.getState().error).toBeNull();
    });
  });
});
