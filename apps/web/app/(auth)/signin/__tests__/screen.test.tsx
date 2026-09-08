import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type * as ReactTypes from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { SignInScreen } from "../screen";

const navigationMocks = vi.hoisted(() => ({
  push: vi.fn(),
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
    navigationMocks.query = "";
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
  });

  it("returns a verified management account to its exact destination", async () => {
    navigationMocks.query = "redirect=%2Fmanage%3Fview%3Dorganizations";
    authMocks.user = { email: "avery@example.org", emailVerified: true };
    render(<SignInScreen />);
    await waitFor(() =>
      expect(navigationMocks.push).toHaveBeenCalledWith(
        "/manage?view=organizations",
      ),
    );
  });

  it.each(["/signin?redirect=/app", "/\\example.com"])(
    "returns to work instead of following %s after sign-in",
    async (destination) => {
      navigationMocks.query = `redirect=${encodeURIComponent(destination)}`;
      authMocks.user = { email: "avery@example.org", emailVerified: true };
      render(<SignInScreen />);

      await waitFor(() =>
        expect(navigationMocks.push).toHaveBeenCalledWith("/app"),
      );
    },
  );

  it("keeps the account handoff attached to the sign-in card", () => {
    render(<SignInScreen />);

    const card = screen
      .getByRole("heading", {
        name: "Pick up where you left off.",
      })
      .closest('[data-slot="card"]');

    expect(card).toContainElement(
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
