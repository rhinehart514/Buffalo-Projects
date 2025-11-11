import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, beforeEach, it, vi } from "vitest";

vi.mock("@/stores/authStore", async () => {
  const { create } = await import("zustand");
  const store = create(() => ({
    user: null,
    loading: false,
    error: null,
    initialize: vi.fn(),
    signIn: vi.fn(),
    signUp: vi.fn(),
    signOut: vi.fn(),
    updateProfile: vi.fn(),
    clearError: vi.fn(),
  }));

  return { useAuthStore: store };
});

import { PlatformNav } from "./PlatformNav";

import { useAuthStore } from "@/stores/authStore";

const renderNav = () =>
  render(
    <MemoryRouter>
      <PlatformNav />
    </MemoryRouter>,
  );

describe("PlatformNav", () => {
  beforeEach(() => {
    useAuthStore.setState({
      user: null,
      loading: false,
      error: null,
    });
  });

  it("renders public navigation and auth actions for guests", () => {
    renderNav();

    expect(screen.getByRole("link", { name: "Community" })).toHaveAttribute(
      "href",
      "/projects",
    );
    expect(screen.getByRole("link", { name: "Resources" })).toHaveAttribute(
      "href",
      "/resources",
    );
    expect(screen.getByRole("link", { name: "About" })).toHaveAttribute(
      "href",
      "/about",
    );
    expect(screen.getByRole("link", { name: "My Work" })).toHaveAttribute(
      "href",
      "/signin?redirect=%2Fdashboard",
    );

    expect(
      screen.getAllByRole("button", { name: "Sign in" })[0],
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Start a workspace" }),
    ).toBeInTheDocument();
  });

  it("renders authenticated state with dashboard link and actions", () => {
    useAuthStore.setState({
      user: {
        uid: "user-1",
        email: "founder@example.com",
        displayName: "Buffalo Founder",
        photoURL: null,
        emailVerified: true,
        firstName: "Buffalo",
        lastName: "Founder",
      },
      loading: false,
      error: null,
    });

    renderNav();

    expect(screen.getByRole("link", { name: "My Work" })).toHaveAttribute(
      "href",
      "/dashboard",
    );
    expect(
      screen.getByRole("button", { name: "New workspace" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Sign in" }),
    ).not.toBeInTheDocument();
  });
});
