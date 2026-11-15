import { render, screen } from "@testing-library/react";
import type * as ReactTypes from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ManagementSignUpScreen } from "./management-screen";

const mocks = vi.hoisted<{
  push: ReturnType<typeof vi.fn>;
  user: { email: string; emailVerified: boolean } | null;
}>(() => ({
  push: vi.fn(),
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
  });

  it("restores verification for an existing unverified account after reload", () => {
    mocks.user = { email: "avery@example.org", emailVerified: false };
    render(
      <ManagementSignUpScreen destination="/organizations/example/claim" />,
    );
    expect(
      screen.getByRole("heading", { name: "Verify your email to continue" }),
    ).toBeInTheDocument();
    expect(mocks.push).not.toHaveBeenCalled();
  });

  it("asks only for an email, with no Builder handle or password", () => {
    render(
      <ManagementSignUpScreen destination="/organizations/example/claim" />,
    );
    expect(screen.getByLabelText("Email address")).toBeInTheDocument();
    expect(screen.queryByLabelText(/handle|password/i)).not.toBeInTheDocument();
    expect(
      screen.getByText(/request stewardship of this organization/i),
    ).toBeInTheDocument();
  });

  it("goes straight to the destination once verified", () => {
    mocks.user = { email: "avery@example.org", emailVerified: true };
    render(
      <ManagementSignUpScreen destination="/organizations/example/claim" />,
    );
    expect(mocks.push).toHaveBeenCalledWith("/organizations/example/claim");
  });
});
