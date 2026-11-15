import { render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { metadata } from "../page";
import { JoinScreen } from "../screen";

import { useAuthStore } from "@/stores/authStore";

const nav = vi.hoisted(() => ({ replace: vi.fn(), query: "" }));
vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(nav.query),
  useRouter: () => ({ replace: nav.replace, push: vi.fn() }),
}));

describe("JoinScreen", () => {
  beforeEach(() => {
    nav.replace.mockReset();
    nav.query = "";
    useAuthStore.setState({ user: null, loading: false, initialized: true });
    vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(null));
  });

  afterEach(() => {
    vi.restoreAllMocks();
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
    useAuthStore.setState({
      user: {
        uid: "u1",
        email: "a@b.co",
        displayName: null,
        photoURL: null,
        emailVerified: true,
      },
    });
    nav.query = "redirect=%2Fapp%2Fproject-1";
    render(<JoinScreen />);
    await vi.waitFor(() =>
      expect(nav.replace).toHaveBeenCalledWith("/app/project-1"),
    );
  });
});
