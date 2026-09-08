import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type * as ReactTypes from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ManagementSignUpScreen } from "./management-screen";

const mocks = vi.hoisted<{
  push: ReturnType<typeof vi.fn>;
  signUp: ReturnType<typeof vi.fn>;
  user: { email: string; emailVerified: boolean } | null;
}>(() => ({
  push: vi.fn(),
  signUp: vi.fn(),
  user: null,
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mocks.push }),
}));

vi.mock("@/stores/authStore", async () => {
  const React = (await vi.importActual("react")) as typeof ReactTypes;
  const state = {
    get user() {
      return mocks.user;
    },
    signUp: mocks.signUp,
    error: null,
    clearError: vi.fn(),
  };
  return {
    useAuthStore: <T,>(selector: (value: typeof state) => T) =>
      React.useSyncExternalStore(
        () => () => undefined,
        () => selector(state),
        () => selector(state),
      ),
  };
});

describe("ManagementSignUpScreen", () => {
  beforeEach(() => {
    mocks.push.mockReset();
    mocks.user = null;
    mocks.signUp.mockReset().mockResolvedValue(undefined);
  });

  it("restores verification for an existing unverified account after reload", () => {
    mocks.user = { email: "avery@example.org", emailVerified: false };
    render(<ManagementSignUpScreen destination="/manage" />);
    expect(
      screen.getByRole("heading", { name: "Verify your email to continue" }),
    ).toBeInTheDocument();
    expect(screen.queryByLabelText("Password")).not.toBeInTheDocument();
    expect(mocks.push).not.toHaveBeenCalled();
  });

  it("creates private auth identity without asking for a Builder handle", async () => {
    const user = userEvent.setup();
    render(
      <ManagementSignUpScreen destination="/manage/organizations/example" />,
    );

    expect(screen.queryByLabelText(/handle/i)).not.toBeInTheDocument();
    expect(
      screen.getByText(
        /an authorized steward grants editing and publishing permissions/i,
      ),
    ).toBeInTheDocument();

    await user.type(screen.getByLabelText("Your name"), "Avery Operator");
    await user.type(screen.getByLabelText("Email"), "avery@example.org");
    await user.type(screen.getByLabelText("Password"), "Strongpass1");
    await user.click(screen.getByRole("button", { name: "Create account" }));

    expect(mocks.signUp).toHaveBeenCalledWith(
      "avery@example.org",
      "Strongpass1",
      { firstName: "Avery Operator" },
    );
    expect(mocks.push).not.toHaveBeenCalled();
    expect(
      screen.getByRole("heading", { name: "Verify your email to continue" }),
    ).toBeInTheDocument();
  });
});
