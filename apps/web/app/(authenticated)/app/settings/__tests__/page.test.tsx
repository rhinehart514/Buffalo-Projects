import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ReactNode } from "react";
import type * as FramerMotion from "motion/react";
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
    pathname: "/app/settings",
    replace: vi.fn(),
    toastError: vi.fn(),
    toastSuccess: vi.fn(),
  };
});

// oxlint-disable-next-line anti-slop/no-module-mocking -- SAFETY: SettingsPage reads router state through Next's client hook and has no injection seam.
vi.mock("next/navigation", () => ({
  usePathname: () => settingsMocks.pathname,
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
vi.mock("motion/react", async () => {
  const actual = await vi.importActual<typeof FramerMotion>("motion/react");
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
  privacyPostResponse?: Promise<Response>;
  builderGetResponses?: Response[];
  builderPutResponses?: Response[];
  deleteResponse?: Response;
}

function setupFetch(builderResponse: Response, options: FetchOptions = {}) {
  let builderGetIndex = 0;
  let builderPutIndex = 0;
  const fetchMock = vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
    const url = input.toString();
    if (url === "/api/builder/me/privacy" && init?.method === "POST") {
      if (options.privacyPostResponse) {
        return options.privacyPostResponse;
      }
      const privacy =
        init.body === JSON.stringify({ privacy: "link" })
          ? "link"
          : init.body === JSON.stringify({ privacy: "public" })
            ? "public"
            : "private";
      if (privacy === "link") {
        return Promise.resolve(
          Response.json({ privacy, shareToken: "profile-share-token" }),
        );
      }
      return Promise.resolve(Response.json({ privacy }));
    }
    if (url === "/api/builder/me/privacy" && init?.method === "PATCH") {
      return Promise.resolve(
        Response.json({ privacy: "link", shareToken: "rotated-share-token" }),
      );
    }
    if (url === "/api/builder/me/privacy" && !init?.method) {
      return Promise.resolve(
        Response.json({ privacy: "link", shareToken: "profile-share-token" }),
      );
    }
    if (url === "/api/builder" && init?.method === "PUT") {
      const response = options.builderPutResponses?.[builderPutIndex];
      builderPutIndex += 1;
      return Promise.resolve(
        response ?? Response.json({ builder: makeBuilder() }),
      );
    }
    if (url === "/api/builder" && !init?.method) {
      const response = options.builderGetResponses?.[builderGetIndex];
      builderGetIndex += 1;
      return Promise.resolve(response ?? builderResponse);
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
  return setupFetch(Response.json({ builder: makeBuilder() }), options);
}

describe("SettingsPage", () => {
  beforeEach(() => {
    settingsMocks.user = null;
    settingsMocks.loading = false;
    settingsMocks.initialized = true;
    settingsMocks.search = "";
    settingsMocks.pathname = "/app/settings";
    settingsMocks.replace.mockClear();
    settingsMocks.toastError.mockClear();
    settingsMocks.toastSuccess.mockClear();
    mockAuth.currentUser = null;
    window.history.replaceState(null, "", "/app/settings");
    vi.stubGlobal("fetch", vi.fn());
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText: vi.fn(async () => undefined) },
    });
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
      "/signin?redirect=%2Fapp%2Fsettings%23profile",
    );
  });

  it("provides a focused personal profile page without the settings sections", async () => {
    settingsMocks.pathname = "/app/profile";
    renderLoadedSettings();
    render(<SettingsPage />);
    expect(
      await screen.findByRole("heading", { name: "Your profile", exact: true }),
    ).toBeVisible();
    expect(screen.getByRole("button", { name: "Save profile" })).toBeVisible();
    expect(
      screen.queryByRole("navigation", { name: "Settings sections" }),
    ).not.toBeInTheDocument();
  });

  it("keeps the confirmed visibility and prevents competing changes while saving", async () => {
    let finishPublication = (_response: Response) => {};
    const privacyPostResponse = new Promise<Response>((resolve) => {
      finishPublication = resolve;
    });
    settingsMocks.pathname = "/app/profile";
    renderLoadedSettings({ privacyPostResponse });
    render(<SettingsPage />);
    await screen.findByRole("link", { name: "Open share link" });

    await userEvent
      .setup()
      .click(screen.getByRole("radio", { name: /^Private/i }));

    expect(screen.getByRole("status")).toHaveTextContent(
      "Saving your sharing choice",
    );
    expect(
      screen.getByRole("radio", { name: /^Anyone with the link/i }),
    ).toHaveAttribute("aria-checked", "true");
    expect(screen.getByRole("radio", { name: /^Public/i })).toHaveAttribute(
      "aria-disabled",
      "true",
    );
    expect(screen.getByRole("button", { name: "Replace link" })).toBeDisabled();

    finishPublication(Response.json({ privacy: "private" }));
    await screen.findByRole("link", { name: "Preview privately" });
    expect(screen.getByRole("radio", { name: /^Private/i })).toHaveAttribute(
      "aria-checked",
      "true",
    );
    expect(
      screen.queryByRole("link", { name: "Open share link" }),
    ).not.toBeInTheDocument();
  });

  it("retains the existing share link when a visibility change fails", async () => {
    settingsMocks.pathname = "/app/profile";
    renderLoadedSettings({
      privacyPostResponse: Promise.resolve(new Response(null, { status: 500 })),
    });
    render(<SettingsPage />);
    await screen.findByRole("link", { name: "Open share link" });
    await userEvent
      .setup()
      .click(screen.getByRole("radio", { name: /^Private/i }));
    await waitFor(() =>
      expect(settingsMocks.toastError).toHaveBeenCalledWith(
        "Failed to update Profile visibility.",
      ),
    );
    expect(
      screen.getByRole("link", { name: "Open share link" }),
    ).toHaveAttribute("href", "/b/jordan?token=profile-share-token");
    expect(
      screen.getByRole("radio", { name: /^Anyone with the link/i }),
    ).toHaveAttribute("aria-checked", "true");
  });

  it("hydrates the builder and section navigation", async () => {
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
        name: "Launch and manage your profile.",
      }),
    ).toBeVisible();
    expect(screen.getByRole("button", { name: "Profile" })).toHaveAttribute(
      "aria-current",
      "true",
    );
    expect(
      screen.queryByRole("button", { name: "Publish" }),
    ).not.toBeInTheDocument();
    expect(fetchMock).toHaveBeenNthCalledWith(
      1,
      "/api/builder",
      expect.objectContaining({
        headers: { Authorization: "Bearer settings-token" },
      }),
    );
    expect(
      screen.queryByRole("heading", { name: "Connections" }),
    ).not.toBeInTheDocument();
    expect(
      fetchMock.mock.calls.some(([input]) =>
        input.toString().includes("/sources/"),
      ),
    ).toBe(false);
    await userEvent
      .setup()
      .click(screen.getByRole("button", { name: "Profile" }));
    expect(screen.getByRole("button", { name: "Profile" })).toHaveAttribute(
      "aria-current",
      "true",
    );
    expect(window.location.hash).toBe("#profile");
    expect(screen.getByRole("heading", { name: "Profile" })).toBeVisible();
    expect(screen.getByLabelText("Handle")).toHaveValue("jordan");
    expect(
      screen.getByRole("link", { name: "Open share link" }),
    ).toHaveAttribute("href", "/b/jordan?token=profile-share-token");
    expect(
      screen.getByText(
        "buffaloprojects.com/b/jordan?token=profile-share-token",
      ),
    ).toBeVisible();
    expect(
      screen.getByText(/Private Projects and work entries stay private/i),
    ).toBeVisible();
    expect(
      screen.queryByRole("heading", { name: "Account" }),
    ).not.toBeInTheDocument();
    expect(
      screen
        .getAllByRole("radio")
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

    await screen.findByRole("heading", {
      name: "Launch and manage your profile.",
    });
    await userEvent
      .setup()
      .click(screen.getByRole("button", { name: "Profile" }));

    expect(screen.getByRole("radio", { name: /^Private/i })).toHaveAttribute(
      "aria-checked",
      "true",
    );
  });

  it("routes legacy publication links into the Profile studio", async () => {
    renderLoadedSettings();
    window.history.replaceState(null, "", "/app/settings#privacy");

    render(<SettingsPage />);

    expect(
      await screen.findByRole("heading", { name: "Profile" }),
    ).toBeVisible();
    expect(screen.getByRole("button", { name: "Profile" })).toHaveAttribute(
      "aria-current",
      "true",
    );
    expect(window.location.hash).toBe("#profile");
  });

  it("keeps a failed identity load distinct from an absent Profile and retries", async () => {
    settingsMocks.user = makeUser();
    mockAuth.currentUser = {
      getIdToken: vi.fn(async () => "settings-token"),
    };
    setupFetch(new Response(null, { status: 500 }), {
      builderGetResponses: [
        new Response(null, { status: 500 }),
        Response.json({ builder: makeBuilder() }),
      ],
    });

    render(<SettingsPage />);

    expect(
      await screen.findByRole("heading", {
        name: "Your Profile settings could not load.",
      }),
    ).toBeVisible();
    await waitFor(() =>
      expect(settingsMocks.toastError).toHaveBeenCalledWith(
        "Failed to load your identity.",
      ),
    );
    expect(
      screen.queryByRole("link", { name: "Set up profile" }),
    ).not.toBeInTheDocument();
    await userEvent
      .setup()
      .click(screen.getByRole("button", { name: "Try again" }));
    expect(
      await screen.findByRole("link", { name: "Open share link" }),
    ).toHaveAttribute("href", "/b/jordan?token=profile-share-token");
  });

  it("shows Profile setup only after a successful absent-Builder response", async () => {
    settingsMocks.user = makeUser();
    mockAuth.currentUser = {
      getIdToken: vi.fn(async () => "settings-token"),
    };
    setupFetch(Response.json({ builder: null }));

    render(<SettingsPage />);

    expect(
      await screen.findByRole("heading", {
        name: "Create your personal profile.",
      }),
    ).toBeVisible();
    expect(screen.getByRole("link", { name: "Set up profile" })).toBeVisible();
  });

  it("handles an unavailable auth token and callback errors without inventing a missing Profile", async () => {
    settingsMocks.user = makeUser();
    settingsMocks.search = "github=error&reason=token_failed";
    mockAuth.currentUser = null;
    setupFetch(Response.json({ builder: null }));

    render(<SettingsPage />);

    expect(
      await screen.findByRole("heading", {
        name: "Your Profile settings could not load.",
      }),
    ).toBeVisible();
    await waitFor(() => {
      expect(settingsMocks.toastError).toHaveBeenCalledWith(
        "GitHub connection failed: token failed",
      );
    });
  });

  it("keeps handle creation inside the Profile studio", async () => {
    settingsMocks.user = makeUser();
    mockAuth.currentUser = {
      getIdToken: vi.fn(async () => "settings-token"),
    };
    setupFetch(Response.json({ builder: makeBuilder({ handle: "" }) }));

    render(<SettingsPage />);

    expect(
      await screen.findByRole("heading", {
        name: "Launch and manage your profile.",
      }),
    ).toBeVisible();
    await userEvent
      .setup()
      .click(screen.getByRole("button", { name: "Profile" }));
    expect(screen.getByLabelText("Handle")).toHaveValue("");
    expect(screen.getByRole("button", { name: "Save profile" })).toBeDisabled();
    expect(
      screen.getByText("Save a handle to create your page URL."),
    ).toBeVisible();
  });

  it("keeps account credentials separate and saves the handle with the profile", async () => {
    const user = userEvent.setup();
    const fetchMock = renderLoadedSettings();

    render(<SettingsPage />);
    await screen.findByRole("heading", {
      name: "Launch and manage your profile.",
    });

    await user.click(screen.getByRole("button", { name: "Account" }));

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
    await user.click(screen.getByRole("button", { name: "Profile" }));
    await waitFor(() =>
      expect(screen.getByRole("heading", { name: "Profile" })).toBeVisible(),
    );
    expect(screen.queryByText("Track")).not.toBeInTheDocument();
    expect(
      screen.queryByText("What kind of work do you ship?"),
    ).not.toBeInTheDocument();
    const nameInput = screen.getByLabelText("Name");
    await user.clear(nameInput);
    await user.type(nameInput, "Jordan Updated");
    const handleInput = screen.getByLabelText("Handle");
    await user.clear(handleInput);
    await user.type(handleInput, "jordan-new");
    await user.click(screen.getByRole("button", { name: "Save profile" }));
    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith(
        "/api/builder",
        expect.objectContaining({
          method: "PUT",
          body: JSON.stringify({ handle: "jordan-new" }),
        }),
      ),
    );
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/builder",
      expect.objectContaining({
        method: "PUT",
        body: JSON.stringify({
          name: "Jordan Updated",
          oneLiner: "Turns local questions into useful work.",
          avatarUrl: "",
          tags: ["React", "Buffalo"],
        }),
      }),
    );
    expect(settingsMocks.toastSuccess).toHaveBeenCalledWith("Profile saved.");
  });

  it("persists privacy choices with optimistic controls", async () => {
    const user = userEvent.setup();
    const fetchMock = renderLoadedSettings();

    render(<SettingsPage />);
    await screen.findByRole("heading", {
      name: "Launch and manage your profile.",
    });

    await user.click(screen.getByRole("button", { name: "Profile" }));
    await user.click(screen.getByRole("radio", { name: /^Public/ }));
    expect(
      await screen.findByRole("link", { name: "Open public Profile" }),
    ).toHaveAttribute("href", "/b/jordan");
    expect(
      screen.queryByText(/token=profile-share-token/i),
    ).not.toBeInTheDocument();
    await user.click(screen.getByText("Work log and vouches"));
    await user.click(
      screen.getByRole("switch", { name: "Work log visibility" }),
    );
    await user.click(
      screen.getByRole("radio", { name: /^Approved vouches only/ }),
    );
    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith(
        "/api/builder/me/privacy",
        expect.objectContaining({
          method: "POST",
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
  });

  it("copies and explicitly rotates the actual tokenized share URL", async () => {
    const user = userEvent.setup();
    const writeText = vi.spyOn(navigator.clipboard, "writeText");
    const fetchMock = renderLoadedSettings();

    render(<SettingsPage />);
    await screen.findByRole("link", { name: "Open share link" });

    await user.click(screen.getByRole("button", { name: "Copy link" }));
    expect(writeText).toHaveBeenCalledWith(
      "http://localhost:3000/b/jordan?token=profile-share-token",
    );

    await user.click(screen.getByRole("button", { name: "Replace link" }));
    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith("/api/builder/me/privacy", {
        method: "PATCH",
        headers: { Authorization: "Bearer settings-token" },
      }),
    );
    expect(
      screen.getByRole("link", { name: "Open share link" }),
    ).toHaveAttribute("href", "/b/jordan?token=rotated-share-token");
  });

  it("routes a private Profile to its authenticated preview without minting a token", async () => {
    settingsMocks.user = makeUser();
    mockAuth.currentUser = {
      getIdToken: vi.fn(async () => "settings-token"),
    };
    const fetchMock = setupFetch(
      Response.json({ builder: makeBuilder({ privacy: "private" }) }),
    );

    render(<SettingsPage />);

    expect(
      await screen.findByRole("link", { name: "Preview privately" }),
    ).toHaveAttribute("href", "/app/profile-preview");
    expect(
      fetchMock.mock.calls.some(
        ([input]) => input.toString() === "/api/builder/me/privacy",
      ),
    ).toBe(false);
    expect(screen.queryByText(/token=/i)).not.toBeInTheDocument();
  });

  it("stops the combined Profile save when the handle transition fails", async () => {
    const user = userEvent.setup();
    const fetchMock = renderLoadedSettings({
      builderPutResponses: [new Response(null, { status: 409 })],
    });

    render(<SettingsPage />);
    await screen.findByRole("heading", {
      name: "Launch and manage your profile.",
    });
    await user.click(screen.getByRole("button", { name: "Profile" }));
    const handleInput = screen.getByLabelText("Handle");
    await user.clear(handleInput);
    await user.type(handleInput, "already-owned");
    await user.click(screen.getByRole("button", { name: "Save profile" }));

    await waitFor(() =>
      expect(settingsMocks.toastError).toHaveBeenCalledWith(
        "That handle is already taken. Choose another.",
      ),
    );
    const profileWrites = fetchMock.mock.calls.filter(
      ([input, init]) =>
        input.toString() === "/api/builder" && init?.method === "PUT",
    );
    expect(profileWrites).toHaveLength(1);
  });

  it("reports credential reauthentication failure and starts a GitHub connection", async () => {
    const user = userEvent.setup();
    const fetchMock = renderLoadedSettings();

    render(<SettingsPage />);
    await screen.findByRole("heading", {
      name: "Launch and manage your profile.",
    });

    await user.click(screen.getByRole("button", { name: "Account" }));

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
    await user.click(await screen.findByRole("button", { name: "Connect" }));
    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith(
        "/api/github/connect",
        expect.objectContaining({
          headers: { Authorization: "Bearer settings-token" },
        }),
      ),
    );
  });

  it("rolls back failed secondary settings saves and keeps the failure visible", async () => {
    const user = userEvent.setup();
    renderLoadedSettings({
      builderPutResponses: [
        new Response(null, { status: 409 }),
        new Response(null, { status: 500 }),
      ],
    });

    render(<SettingsPage />);
    await screen.findByRole("heading", {
      name: "Launch and manage your profile.",
    });
    await user.click(screen.getByRole("button", { name: "Profile" }));
    await user.click(screen.getByText("Work log and vouches"));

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
    expect(settingsMocks.toastError).toHaveBeenCalledWith(
      "Failed to save changes.",
    );
  });

  it("requires the exact handle before account deletion and redirects after confirmation", async () => {
    const user = userEvent.setup();
    const fetchMock = renderLoadedSettings();

    render(<SettingsPage />);
    await screen.findByRole("heading", {
      name: "Launch and manage your profile.",
    });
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
        "GitHub connected. Repository metadata imported.",
      ),
    );
  });
});
