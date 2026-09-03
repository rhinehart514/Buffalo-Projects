import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type * as ReactTypes from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ManagementSignUpScreen } from "./management-screen";

const mocks = vi.hoisted(() => ({
  push: vi.fn(),
  signUp: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: mocks.push }),
}));

vi.mock("@/stores/authStore", async () => {
  const React = (await vi.importActual("react")) as typeof ReactTypes;
  const state = {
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
    mocks.signUp.mockReset().mockResolvedValue(undefined);
  });

  it("creates private auth identity without asking for a Builder handle", async () => {
    const user = userEvent.setup();
    render(
      <ManagementSignUpScreen destination="/manage/organizations/example" />,
    );

    expect(screen.queryByLabelText(/handle/i)).not.toBeInTheDocument();
    expect(
      screen.getByText(/does not create a public profile/i),
    ).toBeInTheDocument();

    await user.type(screen.getByLabelText("Your name"), "Avery Operator");
    await user.type(screen.getByLabelText("Email"), "avery@example.org");
    await user.type(screen.getByLabelText("Password"), "Strongpass1");
    await user.click(
      screen.getByRole("button", { name: "Create private account" }),
    );

    expect(mocks.signUp).toHaveBeenCalledWith(
      "avery@example.org",
      "Strongpass1",
      { firstName: "Avery Operator" },
    );
    expect(mocks.push).toHaveBeenCalledWith("/manage/organizations/example");
  });
});
