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

describe("JoinScreen", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    navigationMocks.push.mockClear();
    authMocks.signUp.mockReset();
    authMocks.signUp.mockResolvedValue(undefined);
    global.fetch = vi.fn(async (input: RequestInfo | URL) => {
      const url = input.toString();
      if (url.includes("/api/artifacts/parse")) {
        return Response.json({
          artifact: {
            type: "url",
            title:
              "Built a launch kit that helps Buffalo student builders turn one shipped project into a public work record",
            description: "A shipped tool for launching student projects.",
            sourceUrl: "https://example.com/launch-kit",
          },
        });
      }
      if (url.includes("/api/builder/handle-check")) {
        return Response.json({ available: true });
      }
      if (url.endsWith("/api/builder")) {
        return Response.json({ defaultProject: { id: "project-123" } });
      }
      return Response.json({}, { status: 404 });
    }) as typeof fetch;
  });

  it("opens on the work source input instead of handle claiming", () => {
    render(<JoinScreen />);

    expect(
      screen.getByRole("heading", { name: "What did you build?" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: "Claim your work page." }),
    ).not.toBeInTheDocument();
  }, 30_000);

  it("collects account and handle only after the work source is parsed", async () => {
    const user = userEvent.setup();

    render(<JoinScreen />);

    await user.type(
      screen.getByPlaceholderText(
        "paste a link, describe what you shipped, or drop a resume / file / folder...",
      ),
      "https://example.com/launch-kit",
    );
    await user.click(screen.getByRole("button", { name: "Continue" }));

    expect(
      await screen.findByRole("heading", {
        name: "Create the account that owns this work record.",
      }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Email")).toBeInTheDocument();
    expect(screen.getByLabelText("Password")).toBeInTheDocument();
    expect(screen.getByLabelText("Your handle")).toHaveValue(
      "built-a-launch-kit-that-helps",
    );

    await waitFor(() => {
      expect(global.fetch).toHaveBeenCalledWith(
        "/api/builder/handle-check?handle=built-a-launch-kit-that-helps",
        expect.any(Object),
      );
    });
  }, 30_000);

  it("lands owned work in the first project workspace after account creation", async () => {
    const user = userEvent.setup();

    render(<JoinScreen />);

    await user.type(
      screen.getByPlaceholderText(
        "paste a link, describe what you shipped, or drop a resume / file / folder...",
      ),
      "https://example.com/launch-kit",
    );
    await user.click(screen.getByRole("button", { name: "Continue" }));

    await screen.findByRole("heading", {
      name: "Create the account that owns this work record.",
    });
    await waitFor(() => {
      expect(screen.getByLabelText("Your handle")).toHaveValue(
        "built-a-launch-kit-that-helps",
      );
    });
    await user.type(screen.getByLabelText("Email"), "builder@example.com");
    await user.type(screen.getByLabelText("Password"), "Password1");

    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: "Create my profile" }),
      ).toBeEnabled();
    });
    await user.click(screen.getByRole("button", { name: "Create my profile" }));

    await waitFor(() => {
      expect(authMocks.signUp).toHaveBeenCalledWith(
        "builder@example.com",
        "Password1",
        {},
      );
      expect(global.fetch).toHaveBeenCalledWith(
        "/api/builder",
        expect.objectContaining({
          method: "POST",
          headers: expect.objectContaining({
            Authorization: "Bearer test-token",
          }),
        }),
      );
      expect(navigationMocks.push).toHaveBeenCalledWith("/app/project-123");
    });
  }, 30_000);
});
