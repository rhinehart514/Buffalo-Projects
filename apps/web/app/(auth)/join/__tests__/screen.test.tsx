import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type * as ReactTypes from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { JoinScreen } from "../screen";

const navigationMocks = vi.hoisted(() => ({
  push: vi.fn(),
}));

const authMocks = vi.hoisted(() => ({
  signUp: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(),
  useRouter: () => ({
    push: navigationMocks.push,
  }),
}));

vi.mock("next/link", async () => {
  const React = (await vi.importActual("react")) as typeof ReactTypes;
  return {
    default: ({
      href,
      children,
      ...props
    }: ReactTypes.AnchorHTMLAttributes<HTMLAnchorElement> & {
      href: string;
    }) => (
      <a href={href} {...props}>
        {children}
      </a>
    ),
  };
});

vi.mock("@/stores/authStore", async () => {
  const React = (await vi.importActual("react")) as typeof ReactTypes;

  return {
    useAuthStore: () => {
      const [error, setError] = React.useState<string | null>(null);

      return {
        user: null,
        loading: false,
        initialized: true,
        signUp: authMocks.signUp,
        error,
        clearError: () => setError(null),
      };
    },
  };
});

vi.mock("firebase/auth", () => ({
  getAuth: () => ({
    currentUser: {
      getIdToken: vi.fn(async () => "test-token"),
    },
  }),
}));

describe("JoinScreen (account-first)", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    navigationMocks.push.mockClear();
    authMocks.signUp.mockReset();
    authMocks.signUp.mockResolvedValue(undefined);
    global.fetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = input.toString();
      if (url.includes("/api/builder/handle-check")) {
        return Response.json({ available: true });
      }
      // Anonymous → no builder yet; work step's GET sees no githubUsername.
      if (url.endsWith("/api/builder")) {
        return Response.json({ builder: null });
      }
      return Response.json({}, { status: 404 });
    }) as typeof fetch;
  });

  it("opens on account creation, before any work step", () => {
    render(<JoinScreen />);

    expect(
      screen.getByRole("heading", { name: "Claim your builder account" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: "Pull in the work worth showing" }),
    ).not.toBeInTheDocument();
  }, 30_000);

  it("collects email, password, and a handle on the first step", () => {
    render(<JoinScreen />);

    expect(screen.getByLabelText("Email")).toBeInTheDocument();
    expect(screen.getByLabelText("Password")).toBeInTheDocument();
    expect(screen.getByLabelText("Your handle")).toBeInTheDocument();
  }, 30_000);

  it("creates the account (deferring projects) then advances to the work step", async () => {
    const user = userEvent.setup();

    render(<JoinScreen />);

    await user.type(screen.getByLabelText("Your handle"), "mybuilder");
    await user.type(screen.getByLabelText("Email"), "builder@example.com");
    await user.type(screen.getByLabelText("Password"), "Password1");

    await waitFor(() => {
      expect(screen.getByRole("button", { name: "Continue" })).toBeEnabled();
    });
    await user.click(screen.getByRole("button", { name: "Continue" }));

    await waitFor(() => {
      expect(authMocks.signUp).toHaveBeenCalledWith(
        "builder@example.com",
        "Password1",
        {},
      );
    });

    // The account is created with projects deferred to the work step.
    const builderPost = (global.fetch as ReturnType<typeof vi.fn>).mock.calls.find(
      ([requestUrl, init]) =>
        requestUrl.toString().endsWith("/api/builder") &&
        (init as RequestInit | undefined)?.method === "POST",
    );
    expect(builderPost).toBeDefined();
    expect(String((builderPost![1] as RequestInit).body)).toContain(
      "skipDefaultProject",
    );

    // Then the work step renders.
    expect(
      await screen.findByRole("heading", {
        name: "Pull in the work worth showing",
      }),
    ).toBeInTheDocument();
  }, 30_000);
});
