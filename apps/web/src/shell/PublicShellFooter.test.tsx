import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { PublicShellFooter } from "./PublicShellFooter";

import { useAuthStore } from "@/stores/authStore";

describe("PublicShellFooter account", () => {
  afterEach(() => useAuthStore.setState({ user: null }));

  it("gives a signed-out visitor the door, never a link that bounces to sign-in", () => {
    useAuthStore.setState({ user: null, initialized: true });
    render(<PublicShellFooter />);
    expect(
      screen.getByRole("button", { name: "Continue with email" }),
    ).toBeVisible();
    expect(
      screen.queryByRole("link", { name: /Your projects/u }),
    ).not.toBeInTheDocument();
  });

  it("leads a signed-in visitor back to their work", () => {
    useAuthStore.setState({
      user: {
        uid: "u1",
        email: "a@b.co",
        displayName: null,
        photoURL: null,
        emailVerified: true,
      },
      initialized: true,
    });
    render(<PublicShellFooter />);
    expect(
      screen.getByRole("link", { name: /Your projects/u }),
    ).toHaveAttribute("href", "/projects");
  });
});
