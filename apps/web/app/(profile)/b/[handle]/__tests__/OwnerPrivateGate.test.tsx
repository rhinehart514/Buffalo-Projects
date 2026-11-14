import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  mockAuth,
  mockOnAuthStateChanged,
  mockUser,
} from "@/test/setup/firebase-mocks";
import { OwnerPrivateGate } from "@/profile/OwnerPrivateGate";

type TestUser = { getIdToken: () => Promise<string> };

const gateMocks = vi.hoisted(() => ({
  currentUser: (() => {
    const user: TestUser | null = null;
    return user;
  })(),
  refresh: vi.fn(),
  toastError: vi.fn(),
  toastSuccess: vi.fn(),
  loggerError: vi.fn(),
}));

// oxlint-disable-next-line anti-slop/no-module-mocking -- SAFETY: OwnerPrivateGate has no router injection seam in this client boundary.
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: gateMocks.refresh }),
}));

// oxlint-disable-next-line anti-slop/no-module-mocking -- SAFETY: toast output is the user-visible error and success boundary.
vi.mock("sonner", () => ({
  toast: {
    error: gateMocks.toastError,
    success: gateMocks.toastSuccess,
  },
}));

// oxlint-disable-next-line anti-slop/no-module-mocking -- SAFETY: logger output is not the product outcome under test.
vi.mock("@/utils/logger", () => ({ logger: { error: gateMocks.loggerError } }));

const originalFetch = global.fetch;

function setCurrentUser(user: TestUser | null) {
  gateMocks.currentUser = user;
  mockAuth.currentUser = user;
}

const subscribeToAuth = async (onUser: (user: TestUser | null) => void) => {
  queueMicrotask(() => onUser(gateMocks.currentUser));
  return () => {};
};
const readToken = async () => gateMocks.currentUser?.getIdToken() ?? null;

describe("OwnerPrivateGate", () => {
  beforeEach(() => {
    gateMocks.currentUser = null;
    gateMocks.refresh.mockClear();
    gateMocks.toastError.mockClear();
    gateMocks.toastSuccess.mockClear();
    gateMocks.loggerError.mockClear();
    mockAuth.currentUser = gateMocks.currentUser;
    mockOnAuthStateChanged.mockImplementation(
      (
        auth: { currentUser: TestUser | null },
        callback: (user: TestUser | null) => void,
      ) => {
        // SAFETY: Firebase invokes this callback asynchronously in production;
        // retaining that ordering prevents a synchronous unsubscribe race.
        queueMicrotask(() => callback(auth.currentUser));
        return vi.fn();
      },
    );
    window.history.pushState({}, "", "/b/alice");
    vi.stubGlobal("fetch", vi.fn());
  });

  afterEach(() => {
    vi.stubGlobal("fetch", originalFetch);
    mockAuth.currentUser = mockUser;
    mockOnAuthStateChanged.mockImplementation(
      (
        auth: { currentUser: TestUser | null },
        callback: (user: TestUser | null) => void,
      ) => {
        callback(auth.currentUser);
        return vi.fn();
      },
    );
  });

  it("leaves the not-found content in place for signed-out viewers", async () => {
    const fetchMock = vi.mocked(global.fetch);

    render(
      <OwnerPrivateGate subscribeToAuth={subscribeToAuth} readToken={readToken}>
        <p>Not found content</p>
      </OwnerPrivateGate>,
    );

    expect(await screen.findByText("Not found content")).toBeInTheDocument();
    await waitFor(() => expect(fetchMock).not.toHaveBeenCalled());
    expect(screen.queryByRole("heading")).not.toBeInTheDocument();
  });

  it("reveals the owner gate only when the viewer's own handle matches the URL", async () => {
    setCurrentUser({
      getIdToken: vi.fn(async () => "owner-token"),
    });
    const fetchMock = vi.mocked(global.fetch);
    fetchMock.mockResolvedValueOnce(
      Response.json({ builder: { handle: "alice", privacy: "link" } }),
    );

    render(
      <OwnerPrivateGate subscribeToAuth={subscribeToAuth} readToken={readToken}>
        <p>Not found content</p>
      </OwnerPrivateGate>,
    );

    expect(
      await screen.findByRole("heading", {
        name: "Your public page is link-only.",
      }),
    ).toBeVisible();
    expect(screen.queryByText("Not found content")).not.toBeInTheDocument();
    expect(screen.getByText("Only you can see this")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Open Projects" })).toHaveAttribute(
      "href",
      "/app",
    );
    expect(fetchMock).toHaveBeenCalledWith("/api/builder", {
      headers: { Authorization: "Bearer owner-token" },
    });
  });

  it("publishes an owner's record and refreshes the route after success", async () => {
    const user = userEvent.setup();
    setCurrentUser({
      getIdToken: vi.fn(async () => "owner-token"),
    });
    const fetchMock = vi.mocked(global.fetch);
    fetchMock
      .mockResolvedValueOnce(
        Response.json({ builder: { handle: "alice", privacy: "private" } }),
      )
      .mockResolvedValueOnce(Response.json({ ok: true }));

    render(
      <OwnerPrivateGate subscribeToAuth={subscribeToAuth} readToken={readToken}>
        <p>Not found content</p>
      </OwnerPrivateGate>,
    );
    await screen.findByRole("heading", {
      name: "Your work is ready. Make it visible.",
    });

    await user.click(
      screen.getByRole("button", { name: "Publish public page" }),
    );

    await waitFor(() => expect(gateMocks.refresh).toHaveBeenCalledOnce());
    expect(gateMocks.toastSuccess).toHaveBeenCalledWith(
      "Your public page is live.",
    );
    expect(fetchMock).toHaveBeenNthCalledWith(2, "/api/builder/me/privacy", {
      method: "POST",
      headers: {
        Authorization: "Bearer owner-token",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ privacy: "public" }),
    });
  });

  it("keeps the gate actionable and reports server errors when publishing fails", async () => {
    const user = userEvent.setup();
    setCurrentUser({
      getIdToken: vi.fn(async () => "owner-token"),
    });
    const fetchMock = vi.mocked(global.fetch);
    fetchMock
      .mockResolvedValueOnce(
        Response.json({ builder: { handle: "alice", privacy: "private" } }),
      )
      .mockResolvedValueOnce(
        Response.json(
          { error: "Publishing is temporarily unavailable." },
          { status: 503 },
        ),
      );

    render(
      <OwnerPrivateGate subscribeToAuth={subscribeToAuth} readToken={readToken}>
        <p>Not found content</p>
      </OwnerPrivateGate>,
    );
    await screen.findByRole("heading", {
      name: "Your work is ready. Make it visible.",
    });

    const publishButton = screen.getByRole("button", {
      name: "Publish public page",
    });
    await user.click(publishButton);

    await waitFor(() =>
      expect(gateMocks.toastError).toHaveBeenCalledWith(
        "Publishing is temporarily unavailable.",
      ),
    );
    expect(publishButton).toBeEnabled();
    expect(gateMocks.refresh).not.toHaveBeenCalled();
  });
});
