import { render, screen } from "@testing-library/react";
import type * as ReactTypes from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { metadata } from "../page";
import { JoinScreen } from "../screen";

const nav = vi.hoisted(() => ({ replace: vi.fn(), query: "" }));
const auth = vi.hoisted<{ user: { email: string } | null }>(() => ({
  user: null,
}));

vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(nav.query),
  useRouter: () => ({ replace: nav.replace, push: vi.fn() }),
}));

vi.mock("@/stores/authStore", async () => {
  const React = (await vi.importActual("react")) as typeof ReactTypes;
  return {
    useAuthStore: <T,>(selector: (state: Record<string, unknown>) => T) => {
      const state = { user: auth.user, loading: false, initialized: true };
      return React.useSyncExternalStore(
        () => () => undefined,
        () => selector(state),
        () => selector(state),
      );
    },
  };
});

vi.mock("@/lib/http/sessionCookie", () => ({
  setSessionCookie: vi.fn().mockResolvedValue(undefined),
}));

describe("JoinScreen", () => {
  beforeEach(() => {
    nav.replace.mockReset();
    nav.query = "";
    auth.user = null;
  });

  it("titles the tab for what it is", () => {
    expect(metadata.title).toBe("Join");
  });

  it("asks for an email and nothing else", () => {
    render(<JoinScreen />);
    expect(
      screen.getByRole("heading", { name: "Start with your email." }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Email address")).toBeInTheDocument();
    expect(
      screen.queryByLabelText(/password|handle|name/i),
    ).not.toBeInTheDocument();
  });

  it("points password holders at sign in, keeping the destination", () => {
    nav.query = "redirect=%2Fapp%2Fproject-1";
    render(<JoinScreen />);
    expect(
      screen.getByRole("link", { name: "Have a password? Sign in" }),
    ).toHaveAttribute("href", "/signin?redirect=%2Fapp%2Fproject-1");
  });

  it("sends someone already in to where they were going", async () => {
    auth.user = { email: "a@b.co" };
    nav.query = "redirect=%2Fapp%2Fproject-1";
    render(<JoinScreen />);
    await vi.waitFor(() =>
      expect(nav.replace).toHaveBeenCalledWith("/app/project-1"),
    );
  });
});
