import { beforeEach, describe, expect, it } from "vitest";

import { useUpdatesStore } from "@/stores/updatesStore";

describe("updatesStore", () => {
  beforeEach(() => {
    // Reset store state between tests
    const store = useUpdatesStore.getState();
    useUpdatesStore.setState({
      seenUpdates: new Set(),
      dismissedUpdates: new Set(),
      isPanelOpen: false,
    });
  });

  describe("initial state", () => {
    it("has empty seenUpdates", () => {
      expect(useUpdatesStore.getState().seenUpdates.size).toBe(0);
    });

    it("has empty dismissedUpdates", () => {
      expect(useUpdatesStore.getState().dismissedUpdates.size).toBe(0);
    });

    it("has panel closed", () => {
      expect(useUpdatesStore.getState().isPanelOpen).toBe(false);
    });
  });

  describe("markAsSeen", () => {
    it("adds update to seenUpdates", () => {
      useUpdatesStore.getState().markAsSeen("update-1");
      expect(useUpdatesStore.getState().seenUpdates.has("update-1")).toBe(true);
    });

    it("does not affect other seen updates", () => {
      useUpdatesStore.getState().markAsSeen("update-1");
      useUpdatesStore.getState().markAsSeen("update-2");
      expect(useUpdatesStore.getState().seenUpdates.has("update-1")).toBe(true);
      expect(useUpdatesStore.getState().seenUpdates.has("update-2")).toBe(true);
    });

    it("is idempotent", () => {
      useUpdatesStore.getState().markAsSeen("update-1");
      useUpdatesStore.getState().markAsSeen("update-1");
      expect(useUpdatesStore.getState().seenUpdates.size).toBe(1);
    });
  });

  describe("markAllAsSeen", () => {
    it("marks multiple updates as seen", () => {
      useUpdatesStore.getState().markAllAsSeen(["a", "b", "c"]);
      const { seenUpdates } = useUpdatesStore.getState();
      expect(seenUpdates.has("a")).toBe(true);
      expect(seenUpdates.has("b")).toBe(true);
      expect(seenUpdates.has("c")).toBe(true);
    });

    it("preserves previously seen updates", () => {
      useUpdatesStore.getState().markAsSeen("existing");
      useUpdatesStore.getState().markAllAsSeen(["new1", "new2"]);
      expect(useUpdatesStore.getState().seenUpdates.has("existing")).toBe(true);
    });

    it("handles empty array", () => {
      useUpdatesStore.getState().markAsSeen("existing");
      useUpdatesStore.getState().markAllAsSeen([]);
      expect(useUpdatesStore.getState().seenUpdates.size).toBe(1);
    });
  });

  describe("dismissUpdate", () => {
    it("adds update to dismissedUpdates", () => {
      useUpdatesStore.getState().dismissUpdate("update-1");
      expect(useUpdatesStore.getState().dismissedUpdates.has("update-1")).toBe(
        true,
      );
    });

    it("also marks dismissed update as seen", () => {
      useUpdatesStore.getState().dismissUpdate("update-1");
      expect(useUpdatesStore.getState().seenUpdates.has("update-1")).toBe(true);
    });
  });

  describe("panel controls", () => {
    it("togglePanel opens when closed", () => {
      useUpdatesStore.getState().togglePanel();
      expect(useUpdatesStore.getState().isPanelOpen).toBe(true);
    });

    it("togglePanel closes when open", () => {
      useUpdatesStore.setState({ isPanelOpen: true });
      useUpdatesStore.getState().togglePanel();
      expect(useUpdatesStore.getState().isPanelOpen).toBe(false);
    });

    it("openPanel sets isPanelOpen to true", () => {
      useUpdatesStore.getState().openPanel();
      expect(useUpdatesStore.getState().isPanelOpen).toBe(true);
    });

    it("closePanel sets isPanelOpen to false", () => {
      useUpdatesStore.setState({ isPanelOpen: true });
      useUpdatesStore.getState().closePanel();
      expect(useUpdatesStore.getState().isPanelOpen).toBe(false);
    });
  });
});
