import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type * as ReactTypes from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { SignInScreen } from "../screen";

const navigationMocks = vi.hoisted(() => ({
  push: vi.fn(),
}));

const authMocks = vi.hoisted(() => ({
  signIn: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: navigationMocks.push,
  }),
  useSearchParams: () => new URLSearchParams(),
}));

vi.mock("@/services/firebaseAuth", () => ({
  authService: {
    resetPassword: vi.fn(),
  },
}));

vi.mock("@/stores/authStore", async () => {
  const React = (await vi.importActual("react")) as typeof ReactTypes;

  return {
    useAuthStore: () => {
      const [error, setError] = React.useState<string | null>(null);

      return {
        user: null,
        signIn: async (email: string, password: string) => {
          authMocks.signIn(email, password);
          setError("Invalid email or password");
          throw new Error("Invalid email or password");
        },
        loading: false,
        error,
        clearError: () => setError(null),
      };
    },
  };
});

describe("SignInScreen", () => {
  beforeEach(() => {
    authMocks.signIn.mockClear();
    navigationMocks.push.mockClear();
  });

  it("keeps the submit button clickable before fields are filled", async () => {
    const user = userEvent.setup();

    render(<SignInScreen />);

    const submitButton = screen.getByRole("button", { name: "Sign in" });

    expect(submitButton).toBeEnabled();

    await user.click(submitButton);

    expect(authMocks.signIn).not.toHaveBeenCalled();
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
