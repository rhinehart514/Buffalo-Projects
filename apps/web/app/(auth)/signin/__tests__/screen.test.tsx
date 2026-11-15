import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type * as ReactTypes from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { SignInScreen } from "../screen";

const navigationMocks = vi.hoisted(() => ({
  push: vi.fn(),
  replace: vi.fn(),
  query: "",
}));

const authMocks = vi.hoisted<{
  signIn: ReturnType<typeof vi.fn>;
  error: string | null;
  user: { email: string; emailVerified: boolean } | null;
  listeners: Set<() => void>;
}>(() => ({
  signIn: vi.fn(),
  error: null,
  user: null,
  listeners: new Set<() => void>(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: navigationMocks.push,
    replace: navigationMocks.replace,
  }),
  useSearchParams: () => new URLSearchParams(navigationMocks.query),
}));

vi.mock("@/services/firebaseAuth", () => ({
  authService: {
    resetPassword: vi.fn(),
  },
}));

vi.mock("@/stores/authStore", async () => {
  const React = (await vi.importActual("react")) as typeof ReactTypes;
  const state = {
    get user() {
      return authMocks.user;
    },
    signIn: async (email: string, password: string) => {
      authMocks.signIn(email, password);
      authMocks.error = "Invalid email or password";
      state.error = authMocks.error;
      authMocks.listeners.forEach((listener) => listener());
      throw new Error("Invalid email or password");
    },
    loading: false,
    error: authMocks.error,
    clearError: () => {
      authMocks.error = null;
      state.error = null;
      authMocks.listeners.forEach((listener) => listener());
    },
  };

  return {
    useAuthStore: <T,>(selector: (state: Record<string, unknown>) => T) =>
      React.useSyncExternalStore(
        (listener) => {
          authMocks.listeners.add(listener);
          return () => authMocks.listeners.delete(listener);
        },
        () => selector(state),
        () => selector(state),
      ),
  };
});

describe("SignInScreen", () => {
  beforeEach(() => {
    authMocks.error = null;
    authMocks.user = null;
    authMocks.listeners.clear();
    authMocks.signIn.mockClear();
    navigationMocks.push.mockClear();
    navigationMocks.replace.mockClear();
    navigationMocks.query = "";
    // The navigation cookie is set before a signed-in person is forwarded.
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(null, { status: 200 }),
    );
  });

  it("preserves organization invitation tokens across the middleware sign-in redirect without putting them in a query", async () => {
    const destination =
      "/manage/organizations/organization%3Atest/invitation?invitation=one";
    navigationMocks.query = new URLSearchParams({
      redirect: destination,
    }).toString();
    window.history.replaceState({}, "", "/signin#invitation-secret");
    render(<SignInScreen />);
    await waitFor(() =>
      expect(
        sessionStorage.getItem(`organization-invitation:${destination}`),
      ).toBe("invitation-secret"),
    );
    expect(window.location.hash).toBe("");
    expect(window.location.search).not.toContain("invitation-secret");
    sessionStorage.clear();
    window.history.replaceState({}, "", "/");
  });

  it("keeps the submit button clickable before fields are filled", async () => {
    const user = userEvent.setup();

    render(<SignInScreen />);

    const submitButton = screen.getByRole("button", { name: "Sign in" });

    expect(submitButton).toBeEnabled();

    await user.click(submitButton);

    expect(authMocks.signIn).not.toHaveBeenCalled();
  });

  it("keeps an unverified management account at verification", () => {
    navigationMocks.query = "redirect=%2Fmanage%3Fview%3Dorganizations";
    authMocks.user = { email: "avery@example.org", emailVerified: false };
    render(<SignInScreen />);
    expect(
      screen.getByRole("heading", { name: "Verify your email to continue" }),
    ).toBeInTheDocument();
    expect(navigationMocks.push).not.toHaveBeenCalled();
    expect(navigationMocks.replace).not.toHaveBeenCalled();
  });

  it("returns an unverified member to the grant-authorized organization workspace", async () => {
    const destination = "/manage/organizations/organization%3Aexample";
    navigationMocks.query = new URLSearchParams({
      redirect: destination,
    }).toString();
    authMocks.user = { email: "avery@example.org", emailVerified: false };
    render(<SignInScreen />);
    await waitFor(() =>
      expect(navigationMocks.replace).toHaveBeenCalledWith(destination),
    );
    expect(
      screen.queryByRole("heading", { name: "Verify your email to continue" }),
    ).not.toBeInTheDocument();
  });

  it("returns a verified management account to its exact destination", async () => {
    navigationMocks.query = "redirect=%2Fmanage%3Fview%3Dorganizations";
    authMocks.user = { email: "avery@example.org", emailVerified: true };
    render(<SignInScreen />);
    await waitFor(() =>
      expect(navigationMocks.replace).toHaveBeenCalledWith(
        "/manage?view=organizations",
      ),
    );
  });

  it("preserves the public object, filters, and fragment after sign-in", async () => {
    const destination = "/events?item=event%3Aone&view=list#details";
    navigationMocks.query = `redirect=${encodeURIComponent(destination)}`;
    authMocks.user = { email: "avery@example.org", emailVerified: true };
    render(<SignInScreen />);
    await waitFor(() =>
      expect(navigationMocks.replace).toHaveBeenCalledWith(destination),
    );
  });

  it("lands on the profile when there is nowhere to return to", async () => {
    navigationMocks.query = "";
    authMocks.user = { email: "avery@example.org", emailVerified: true };
    render(<SignInScreen />);

    await waitFor(() =>
      expect(navigationMocks.replace).toHaveBeenCalledWith("/app"),
    );
  });

  it.each(["/signin?redirect=/app", "/\\example.com"])(
    "lands on the profile instead of following %s after sign-in",
    async (destination) => {
      navigationMocks.query = `redirect=${encodeURIComponent(destination)}`;
      authMocks.user = { email: "avery@example.org", emailVerified: true };
      render(<SignInScreen />);

      await waitFor(() =>
        expect(navigationMocks.replace).toHaveBeenCalledWith("/app"),
      );
    },
  );

  it("sets the navigation cookie before forwarding, and stays put when it can't", async () => {
    vi.spyOn(globalThis, "fetch").mockRejectedValue(new TypeError("offline"));
    authMocks.user = { email: "avery@example.org", emailVerified: true };
    render(<SignInScreen />);

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "open your work",
    );
    expect(navigationMocks.replace).not.toHaveBeenCalled();
  });

  it("says where a signed-in person is going instead of showing the form", () => {
    authMocks.user = { email: "avery@example.org", emailVerified: true };
    render(<SignInScreen />);
    expect(screen.getByRole("status")).toHaveTextContent("Opening your work");
    expect(screen.queryByLabelText(/password/i)).not.toBeInTheDocument();
  });

  it("keeps the account handoff in the sign-in column", () => {
    render(<SignInScreen />);

    const column = screen
      .getByRole("heading", {
        name: "Pick up where you left off.",
      })
      .closest('[data-slot="auth-column"]');

    expect(column).toContainElement(
      screen.getByRole("link", { name: "Create account" }),
    );
  });

  it("keeps resource-management signup out of Builder onboarding", () => {
    navigationMocks.query =
      "redirect=%2Fmanage%2Forganizations%2Forganization%253Aexample";

    render(<SignInScreen />);

    expect(
      screen.getByRole("heading", {
        name: "Sign in to manage.",
      }),
    ).toBeInTheDocument();
    expect(
      screen.queryByText("Continue with LinkedIn"),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Create account" }),
    ).toHaveAttribute(
      "href",
      "/signup?redirect=%2Fmanage%2Forganizations%2Forganization%253Aexample",
    );
  });

  it("keeps Organization stewardship requests out of Builder onboarding", () => {
    navigationMocks.query =
      "redirect=%2Forganizations%2Ftest-organization%2Fclaim";

    render(<SignInScreen />);

    expect(
      screen.getByRole("heading", {
        name: "Sign in to manage.",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Create account" }),
    ).toHaveAttribute(
      "href",
      "/signup?redirect=%2Forganizations%2Ftest-organization%2Fclaim",
    );
  });

  it("clears submitted credential feedback when the password changes", async () => {
    const user = userEvent.setup();

    render(<SignInScreen />);

    await user.type(screen.getByLabelText("Email"), "qa@example.com");
    await user.type(screen.getByLabelText("Password"), "wrong-password");
    await user.click(screen.getByRole("button", { name: "Sign in" }));

    expect(authMocks.signIn).toHaveBeenCalledWith(
      "qa@example.com",
      "wrong-password",
    );
    expect(
      await screen.findByText("Incorrect email or password."),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Password")).toHaveAttribute(
      "aria-invalid",
      "true",
    );

    await user.type(screen.getByLabelText("Password"), "x");

    await waitFor(() => {
      expect(
        screen.queryByText("Incorrect email or password."),
      ).not.toBeInTheDocument();
    });
    expect(screen.getByLabelText("Password")).toHaveAttribute(
      "aria-invalid",
      "false",
    );
  });
});
