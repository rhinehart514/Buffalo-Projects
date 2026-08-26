import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import type * as FramerMotion from "framer-motion";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { mockAuth } from "@/test/setup/firebase-mocks";
import type { Builder, User } from "@/types/domain";

const settingsMocks = vi.hoisted(() => {
  const signedOutUser: User | null = null;
  return {
    user: signedOutUser,
    loading: false,
    initialized: true,
    search: "",
    replace: vi.fn(),
    toastError: vi.fn(),
    toastSuccess: vi.fn(),
  };
});

// oxlint-disable-next-line anti-slop/no-module-mocking -- SAFETY: SettingsPage reads router state through Next's client hook and has no injection seam.
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: settingsMocks.replace }),
  useSearchParams: () => new URLSearchParams(settingsMocks.search),
}));

// oxlint-disable-next-line anti-slop/no-module-mocking -- SAFETY: the page's auth selector is the boundary under test.
vi.mock("@/stores/authStore", () => ({
  useAuthStore: <T,>(selector: (state: typeof settingsMocks) => T): T =>
    selector(settingsMocks),
}));

// oxlint-disable-next-line anti-slop/no-module-mocking -- SAFETY: toast calls are consequential user feedback asserted by this journey.
vi.mock("sonner", () => ({
  toast: {
    error: settingsMocks.toastError,
    success: settingsMocks.toastSuccess,
  },
}));

// oxlint-disable-next-line anti-slop/no-module-mocking -- SAFETY: caught reauthentication failures are asserted through UI feedback, not logger output.
vi.mock("@/utils/logger", () => ({
  logger: { error: vi.fn(), warn: vi.fn() },
}));

// oxlint-disable-next-line anti-slop/no-module-mocking -- SAFETY: jsdom has no animation clock; immediate presence keeps section orchestration observable.
vi.mock("framer-motion", async () => {
  const actual = await vi.importActual<typeof FramerMotion>("framer-motion");
  return {
    ...actual,
    AnimatePresence: ({ children }: { children: ReactNode }) => children,
    m: {
      div: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
    },
    useReducedMotion: () => true,
  };
});

import SettingsPage from "../page";

function makeUser(): User {
  return {
    uid: "user-1",
    email: "jordan@example.com",
    displayName: "Jordan Builder",
    photoURL: null,
    emailVerified: true,
  };
}

function makeBuilder(overrides: Partial<Builder> = {}): Builder {
  return {
    uid: "user-1",
    name: "Jordan Builder",
    handle: "jordan",
    email: "jordan@example.com",
    track: "builder",
    role: "builder",
    mode: "solo",
    tags: ["React", "Buffalo"],
    privacy: "link",
    evidenceTrack: "product",
    oneLiner: "Turns local questions into useful work.",
    openTo: ["feedback"],
    socialLinks: { github: "https://github.com/jordan" },
    createdAt: new Date("2026-01-01T12:00:00.000Z"),
    lastActiveAt: new Date("2026-08-20T12:00:00.000Z"),
    ...overrides,
  };
}

interface FetchOptions {
  builderPutResponses?: Response[];
  notificationPatchResponse?: Response;
  deleteResponse?: Response;
}

function setupFetch(
  builderResponse: Response,
  notificationResponse = Response.json({
    preferences: {
      email: {
        vouchRequests: true,
        viewNotifications: false,
        marketing: true,
      },
    },
  }),
  options: FetchOptions = {},
) {
  let builderPutIndex = 0;
  const fetchMock = vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
    const url = input.toString();
    if (url === "/api/builder" && init?.method === "PUT") {
      const response = options.builderPutResponses?.[builderPutIndex];
      builderPutIndex += 1;
      return Promise.resolve(
        response ?? Response.json({ builder: makeBuilder() }),
      );
    }
    if (url === "/api/builder" && !init?.method) {
      return Promise.resolve(builderResponse);
    }
    if (url === "/api/builder/me/notifications" && !init?.method) {
      return Promise.resolve(notificationResponse);
    }
    if (url === "/api/builder/me/notifications" && init?.method === "PATCH") {
      return Promise.resolve(
        options.notificationPatchResponse ?? Response.json({}),
      );
    }
    if (url === "/api/builder/me" && init?.method === "DELETE") {
      return Promise.resolve(options.deleteResponse ?? Response.json({}));
    }
    return Promise.resolve(Response.json({}));
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

function renderLoadedSettings(options: FetchOptions = {}) {
  settingsMocks.user = makeUser();
  mockAuth.currentUser = {
    getIdToken: vi.fn(async () => "settings-token"),
  };
  return setupFetch(
    Response.json({ builder: makeBuilder() }),
    undefined,
    options,
  );
}

describe("SettingsPage", () => {
  beforeEach(() => {
    settingsMocks.user = null;
    settingsMocks.loading = false;
    settingsMocks.initialized = true;
    settingsMocks.search = "";
    settingsMocks.replace.mockClear();
    settingsMocks.toastError.mockClear();
    settingsMocks.toastSuccess.mockClear();
    mockAuth.currentUser = null;
    window.history.replaceState(null, "", "/app/settings#account");
    vi.stubGlobal("fetch", vi.fn());
  });

  it("communicates the auth initialization loading state", () => {
    settingsMocks.loading = true;
    settingsMocks.initialized = false;

    render(<SettingsPage />);

    expect(
      screen.getByRole("status", { name: "Loading settings" }),
    ).toBeInTheDocument();
  });

  it("offers a direct sign-in handoff for a signed-out viewer", async () => {
    const user = userEvent.setup();
    render(<SettingsPage />);

    expect(
      screen.getByText(
        "Sign in to manage account, privacy, and project settings.",
      ),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Sign in" }));
    expect(settingsMocks.replace).toHaveBeenCalledWith(
      "/signin?redirect=/app/settings",
    );
  });

  it("hydrates the builder, notification preferences, and section navigation", async () => {
    const builder = makeBuilder();
    const authUser = makeUser();
    settingsMocks.user = authUser;
    mockAuth.currentUser = {
      getIdToken: vi.fn(async () => "settings-token"),
    };
    const fetchMock = setupFetch(Response.json({ builder }));

    render(<SettingsPage />);

    expect(
      await screen.findByRole("heading", {
        name: "Account and page settings.",
      }),
    ).toBeVisible();
    expect(screen.getByText("jordan@example.com")).toBeInTheDocument();
    expect(
      screen.getByText("buffaloprojects.com/b/jordan"),
    ).toBeInTheDocument();
    expect(fetchMock).toHaveBeenNthCalledWith(
      1,
      "/api/builder",
      expect.objectContaining({
        headers: { Authorization: "Bearer settings-token" },
      }),
    );
    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      "/api/builder/me/notifications",
      expect.objectContaining({
        headers: { Authorization: "Bearer settings-token" },
      }),
    );

    await userEvent
      .setup()
      .click(screen.getByRole("button", { name: "Visibility" }));
    expect(screen.getByRole("button", { name: "Visibility" })).toHaveAttribute(
      "aria-current",
      "true",
    );
    expect(window.location.hash).toBe("#privacy");
    expect(
      screen.getByRole("heading", { name: "Visibility", hidden: true }),
    ).toBeInTheDocument();
    expect(
      screen
        .getAllByRole("radio", { hidden: true })
        .some((radio) => radio.getAttribute("aria-checked") === "true"),
    ).toBe(true);
  });

  it("fails closed when a legacy builder has no privacy field", async () => {
    settingsMocks.user = makeUser();
    mockAuth.currentUser = {
      getIdToken: vi.fn(async () => "settings-token"),
    };
    setupFetch(Response.json({ builder: makeBuilder({ privacy: undefined }) }));

    render(<SettingsPage />);

    await screen.findByRole("heading", { name: "Account and page settings." });
    await userEvent
      .setup()
      .click(screen.getByRole("button", { name: "Visibility" }));

    expect(
      screen.getByRole("radio", { name: /Private \(only you\)/i }),
    ).toHaveAttribute("aria-checked", "true");
  });

  it("reports a failed identity load and leaves a recoverable create-profile state", async () => {
    settingsMocks.user = makeUser();
    mockAuth.currentUser = {
      getIdToken: vi.fn(async () => "settings-token"),
    };
    setupFetch(new Response(null, { status: 500 }));

    render(<SettingsPage />);

    expect(
      await screen.findByRole("heading", {
        name: "Create the work page for this account.",
      }),
    ).toBeVisible();
    await waitFor(() =>
      expect(settingsMocks.toastError).toHaveBeenCalledWith(
        "Failed to load your identity.",
      ),
    );
    expect(
      screen.getByRole("link", { name: "Show your work" }),
    ).toHaveAttribute("href", "/join");
  });

  it("handles an unavailable auth token and callback errors without exposing settings", async () => {
    settingsMocks.user = makeUser();
    settingsMocks.search = "github=error&linkedin=not_configured";
    mockAuth.currentUser = null;
    setupFetch(Response.json({ builder: null }));

    render(<SettingsPage />);

    expect(
      await screen.findByRole("heading", {
        name: "Create the work page for this account.",
      }),
    ).toBeVisible();
    await waitFor(() => {
      expect(settingsMocks.toastError).toHaveBeenCalledWith(
        "GitHub connection failed: unknown",
      );
      expect(settingsMocks.toastError).toHaveBeenCalledWith(
        "LinkedIn connection is not available in this environment.",
      );
    });
  });

  it("keeps the claim-handle route explicit when a signed-in profile has no handle", async () => {
    settingsMocks.user = makeUser();
    mockAuth.currentUser = {
      getIdToken: vi.fn(async () => "settings-token"),
    };
    setupFetch(Response.json({ builder: makeBuilder({ handle: "" }) }));

    render(<SettingsPage />);

    expect(
      await screen.findByRole("heading", {
        name: "Account and page settings.",
      }),
    ).toBeVisible();
    expect(screen.getByRole("link", { name: "Claim handle" })).toHaveAttribute(
      "href",
      "/app/settings#account",
    );
  });

  it("keeps account and identity saves explicit and validates credential edits before network work", async () => {
    const user = userEvent.setup();
    const fetchMock = renderLoadedSettings();

    render(<SettingsPage />);
    await screen.findByRole("heading", { name: "Account and page settings." });

    const changeButtons = screen.getAllByRole("button", { name: "Change" });
    const emailChange = changeButtons.at(0);
    if (!emailChange) {
      throw new Error("Expected email Change action.");
    }
    await user.click(emailChange);
    await user.type(
      screen.getByPlaceholderText("New email"),
      "new@example.com",
    );
    await user.click(screen.getByRole("button", { name: "Update email" }));
    expect(screen.getByText("Emails do not match.")).toBeInTheDocument();
    await user.type(
      screen.getByPlaceholderText("Confirm new email"),
      "new@example.com",
    );
    await user.click(screen.getByRole("button", { name: "Update email" }));
    expect(
      screen.getByText("Enter your current password."),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Cancel" }));
    await user.click(screen.getByRole("button", { name: "Update password" }));
    await user.type(screen.getByPlaceholderText("New"), "short");
    await user.type(screen.getByPlaceholderText("Confirm"), "different");
    await user.click(screen.getByRole("button", { name: "Update password" }));
    expect(screen.getByText("Passwords do not match.")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Cancel" }));
    const handleChange = screen
      .getAllByRole("button", { name: "Change" })
      .at(1);
    if (!handleChange) {
      throw new Error("Expected handle Change action.");
    }
    await user.click(handleChange);
    const handleInput = screen.getByPlaceholderText("handle");
    await user.clear(handleInput);
    await user.type(handleInput, "jordan-new");
    await user.click(
      screen.getByRole("button", { name: "Save account changes" }),
    );
    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith(
        "/api/builder",
        expect.objectContaining({
          method: "PUT",
          body: JSON.stringify({ handle: "jordan-new" }),
        }),
      ),
    );
    expect(settingsMocks.toastSuccess).toHaveBeenCalledWith(
      "Account changes saved.",
    );

    await user.click(screen.getByRole("button", { name: "Identity" }));
    await waitFor(() =>
      expect(screen.getByRole("heading", { name: "Identity" })).toBeVisible(),
    );
    const nameInput = screen.getByLabelText("Name");
    await user.clear(nameInput);
    await user.type(nameInput, "Jordan Updated");
    await user.click(screen.getByRole("button", { name: "Save identity" }));
    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith(
        "/api/builder",
        expect.objectContaining({
          method: "PUT",
          body: expect.stringContaining('"name":"Jordan Updated"'),
        }),
      ),
    );
    expect(settingsMocks.toastSuccess).toHaveBeenCalledWith("Identity saved.");
  });

  it("persists privacy and notification choices with optimistic controls", async () => {
    const user = userEvent.setup();
    const fetchMock = renderLoadedSettings();

    render(<SettingsPage />);
    await screen.findByRole("heading", { name: "Account and page settings." });

    await user.click(screen.getByRole("button", { name: "Visibility" }));
    await user.click(screen.getByRole("radio", { name: /^Public/ }));
    await user.click(
      screen.getByRole("switch", { name: "Work log visibility" }),
    );
    await user.click(
      screen.getByRole("radio", { name: /^Approved vouches only/ }),
    );
    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith(
        "/api/builder",
        expect.objectContaining({
          method: "PUT",
          body: JSON.stringify({ privacy: "public" }),
        }),
      ),
    );
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/builder",
      expect.objectContaining({
        method: "PUT",
        body: JSON.stringify({ logVisible: false }),
      }),
    );

    await user.click(screen.getByRole("button", { name: "Notifications" }));
    await user.click(screen.getByRole("switch", { name: "Marketing emails" }));
    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith(
        "/api/builder/me/notifications",
        expect.objectContaining({
          method: "PATCH",
          body: JSON.stringify({ email: { marketing: false } }),
        }),
      ),
    );
    expect(settingsMocks.toastSuccess).toHaveBeenCalledWith(
      "Notification preference updated.",
    );
  });

  it("reports credential reauthentication failure and starts a GitHub connection", async () => {
    const user = userEvent.setup();
    const fetchMock = renderLoadedSettings();

    render(<SettingsPage />);
    await screen.findByRole("heading", { name: "Account and page settings." });

    const emailChange = screen.getAllByRole("button", { name: "Change" }).at(0);
    if (!emailChange) {
      throw new Error("Expected email Change action.");
    }
    await user.click(emailChange);
    await user.type(
      screen.getByPlaceholderText("New email"),
      "new@example.com",
    );
    await user.type(
      screen.getByPlaceholderText("Confirm new email"),
      "new@example.com",
    );
    await user.type(screen.getByPlaceholderText("Current password"), "wrong");
    await user.click(screen.getByRole("button", { name: "Update email" }));
    expect(screen.getByText("Incorrect current password.")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Cancel" }));
    await user.click(screen.getByRole("button", { name: "Update password" }));
    const newPassword = screen.getByPlaceholderText("New");
    const confirmPassword = screen.getByPlaceholderText("Confirm");
    await user.type(newPassword, "short");
    await user.type(confirmPassword, "short");
    await user.click(screen.getByRole("button", { name: "Update password" }));
    expect(
      screen.getByText("Password must be at least 8 characters."),
    ).toBeInTheDocument();
    await user.clear(newPassword);
    await user.clear(confirmPassword);
    await user.type(newPassword, "longpassword");
    await user.type(confirmPassword, "longpassword");
    await user.click(screen.getByRole("button", { name: "Update password" }));
    expect(
      screen.getByText("Password must contain an uppercase letter."),
    ).toBeInTheDocument();
    await user.clear(newPassword);
    await user.clear(confirmPassword);
    await user.type(newPassword, "Longpassword");
    await user.type(confirmPassword, "Longpassword");
    await user.click(screen.getByRole("button", { name: "Update password" }));
    expect(
      screen.getByText("Password must contain a number."),
    ).toBeInTheDocument();
    await user.clear(newPassword);
    await user.clear(confirmPassword);
    await user.type(newPassword, "StrongPass1");
    await user.type(confirmPassword, "StrongPass1");
    await user.click(screen.getByRole("button", { name: "Update password" }));
    expect(
      screen.getByText("Enter your current password."),
    ).toBeInTheDocument();
    await user.type(screen.getByPlaceholderText("Current"), "wrong");
    await user.click(screen.getByRole("button", { name: "Update password" }));
    expect(screen.getByText("Incorrect current password.")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Connections" }));
    await user.click(screen.getByRole("button", { name: "Connect" }));
    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith(
        "/api/github/connect",
        expect.objectContaining({
          headers: { Authorization: "Bearer settings-token" },
        }),
      ),
    );
  });

  it("rolls back failed immediate settings saves and keeps the failure visible", async () => {
    const user = userEvent.setup();
    const fetchMock = renderLoadedSettings({
      builderPutResponses: [
        new Response(null, { status: 409 }),
        new Response(null, { status: 500 }),
        new Response("not-json", { status: 200 }),
      ],
      notificationPatchResponse: new Response(null, { status: 500 }),
    });

    render(<SettingsPage />);
    await screen.findByRole("heading", { name: "Account and page settings." });
    await user.click(screen.getByRole("button", { name: "Visibility" }));

    await user.click(screen.getByRole("radio", { name: /^Public/ }));
    await user.click(
      screen.getByRole("switch", { name: "Work log visibility" }),
    );
    await user.click(
      screen.getByRole("radio", { name: /^Approved vouches only/ }),
    );
    await waitFor(() =>
      expect(settingsMocks.toastError).toHaveBeenCalledWith(
        "That handle is already taken. Choose another.",
      ),
    );
    expect(settingsMocks.toastError).toHaveBeenCalledWith(
      "Failed to save changes.",
    );
    expect(settingsMocks.toastSuccess).toHaveBeenCalledWith(
      "Vouch policy updated.",
    );

    await user.click(screen.getByRole("button", { name: "Notifications" }));
    const marketing = screen.getByRole("switch", { name: "Marketing emails" });
    await user.click(marketing);
    await waitFor(() =>
      expect(settingsMocks.toastError).toHaveBeenCalledWith(
        "Failed to save notification preference.",
      ),
    );
    expect(marketing).toHaveAttribute("aria-checked", "true");
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/builder/me/notifications",
      expect.objectContaining({ method: "PATCH" }),
    );
  });

  it("requires the exact handle before account deletion and redirects after confirmation", async () => {
    const user = userEvent.setup();
    const fetchMock = renderLoadedSettings();

    render(<SettingsPage />);
    await screen.findByRole("heading", { name: "Account and page settings." });
    await user.click(screen.getByRole("button", { name: "Danger zone" }));
    await user.click(screen.getByRole("button", { name: "Delete account" }));

    const deleteButton = screen.getByRole("button", { name: "Delete forever" });
    expect(deleteButton).toBeDisabled();
    const confirm = screen.getByPlaceholderText("jordan");
    await user.type(confirm, "jordan");
    expect(deleteButton).toBeEnabled();
    await user.click(deleteButton);

    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith("/api/builder/me", {
        method: "DELETE",
        headers: {
          Authorization: "Bearer settings-token",
          "X-Confirm-Delete": "jordan",
        },
      }),
    );
    expect(settingsMocks.replace).toHaveBeenCalledWith("/");
  });

  it("surfaces redirect feedback without hiding the signed-out handoff", async () => {
    settingsMocks.search = "github=connected";

    render(<SettingsPage />);

    expect(
      screen.getByText(
        "Sign in to manage account, privacy, and project settings.",
      ),
    ).toBeInTheDocument();
    await waitFor(() =>
      expect(settingsMocks.toastSuccess).toHaveBeenCalledWith(
        "GitHub connected. Your tags and activity will auto-sync.",
      ),
    );
  });
});
