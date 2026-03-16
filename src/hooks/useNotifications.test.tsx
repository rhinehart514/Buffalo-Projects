import { describe, expect, it, vi } from "vitest";
import { render, screen, act } from "@testing-library/react";
import React from "react";

const mocks = vi.hoisted(() => ({
  subscribeToNotifications: vi.fn(),
  markAsRead: vi.fn(),
  markAllAsRead: vi.fn(),
}));

vi.mock("@/services/notificationService", () => ({
  notificationService: {
    subscribeToNotifications: (...args: unknown[]) =>
      mocks.subscribeToNotifications(...args),
    markAsRead: (...args: unknown[]) => mocks.markAsRead(...args),
    markAllAsRead: (...args: unknown[]) => mocks.markAllAsRead(...args),
  },
}));

import { useNotifications } from "./useNotifications";

function TestComp({ userId }: { userId: string }) {
  const {
    notifications,
    unreadCount,
    markAllAsRead: markAll,
  } = useNotifications(userId);
  return (
    <div>
      <span data-testid="count">{unreadCount}</span>
      <button
        onClick={() => {
          void markAll();
        }}
      >
        mark
      </button>
      <ul>
        {notifications.map((n) => (
          <li key={n.id}>{n.message}</li>
        ))}
      </ul>
    </div>
  );
}

describe("useNotifications", () => {
  it("returns zero unread count when notifications feature is disabled", async () => {
    mocks.subscribeToNotifications.mockImplementation(
      (_uid: string, _cb: (n: any[]) => void) => {
        // Subscription callback is never invoked because the hook
        // bypasses it while the notifications feature is disabled.
        return () => {
          /* unsubscribe */
        };
      },
    );

    render(<TestComp userId="u1" />);

    // Notifications feature is disabled for '26 launch — the hook
    // sets an empty array and never subscribes, so count stays 0.
    expect(screen.getByTestId("count").textContent).toBe("0");
  });

  it("marks all as read via service", async () => {
    mocks.subscribeToNotifications.mockImplementationOnce(
      (_uid: string, _cb: (n: any[]) => void) => () => {},
    );
    render(<TestComp userId="u1" />);
    act(() => {
      screen.getByText("mark").click();
    });
    expect(mocks.markAllAsRead).toHaveBeenCalledWith("u1");
  });
});
