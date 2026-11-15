import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { PublicShellFooter } from "./PublicShellFooter";

const auth = vi.hoisted(() => ({
  user: null as null | { uid: string },
  initialized: true,
}));
vi.mock("@/stores/authStore", () => ({
  useAuthStore: <T,>(selector: (state: typeof auth) => T): T => selector(auth),
}));

describe("PublicShellFooter account", () => {
  it("gives a signed-out visitor the door, never a link that bounces to sign-in", () => {
    auth.user = null;
    render(<PublicShellFooter />);
    expect(
      screen.getByRole("button", { name: "Continue with email" }),
    ).toBeVisible();
    expect(
      screen.queryByRole("link", { name: /Your projects/u }),
    ).not.toBeInTheDocument();
  });

  it("leads a signed-in visitor back to their work", () => {
    auth.user = { uid: "u1" };
    render(<PublicShellFooter />);
    expect(
      screen.getByRole("link", { name: /Your projects/u }),
    ).toHaveAttribute("href", "/app");
  });
});
