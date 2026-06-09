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
      email: "builder@example.com",
    },
  }),
}));

describe("JoinScreen (paste-first)", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    sessionStorage.clear();
    navigationMocks.push.mockClear();
    authMocks.signUp.mockReset();
    authMocks.signUp.mockResolvedValue(undefined);
    global.fetch = vi.fn(
      async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = input.toString();
        if (url.includes("/api/builder/handle-check")) {
          return Response.json({ available: true });
        }
        if (url.includes("/api/artifacts/parse")) {
          return Response.json({
            artifact: {
              type: "github",
              title: "puck-tracker",
              description: "Shot tracking for club hockey.",
              sourceUrl: "https://github.com/builder/puck-tracker",
              enriched: true,
            },
          });
        }
        if (url.includes("/api/events/claim")) {
          return Response.json({ ok: true });
        }
        if (url.endsWith("/api/builder")) {
          if (init?.method === "POST") {
            return Response.json({ defaultProject: { id: "proj-1" } });
          }
          // Anonymous → no builder yet.
          return Response.json({ builder: null });
        }
        if (url.includes("/api/builder/projects")) {
          return Response.json({ ok: true });
        }
        return Response.json({}, { status: 404 });
      },
    ) as typeof fetch;
  });

  it("opens on the work step — paste before any account exists", () => {
    render(<JoinScreen />);

    expect(
      screen.getByRole("heading", { name: "See your work as a record" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: "Keep this record" }),
    ).not.toBeInTheDocument();
    // The account step's fields are not on screen yet.
    expect(screen.queryByLabelText("Email")).not.toBeInTheDocument();
  }, 30_000);

  it("parses a paste into the record preview with provenance", async () => {
    const user = userEvent.setup();
    render(<JoinScreen />);

    await user.type(
      screen.getByPlaceholderText(/A repo URL, a Devpost project/),
      "https://github.com/builder/puck-tracker",
    );
    await user.click(screen.getByRole("button", { name: "Add to record" }));

    // The candidate lands in the preview rail with its trust source visible.
    expect(await screen.findByDisplayValue("puck-tracker")).toBeInTheDocument();
    expect(screen.getByText(/Sourced from GitHub/)).toBeInTheDocument();

    // The agent view renders the JSON-twin shape of the same data.
    await user.click(screen.getByRole("tab", { name: "Agent view" }));
    expect(
      screen.getByText(/"trust": "sourced_from_github"/),
    ).toBeInTheDocument();
  }, 30_000);

  it("advances to the claim step, then saves the record under the handle", async () => {
    const user = userEvent.setup();
    render(<JoinScreen />);

    await user.type(
      screen.getByPlaceholderText(/A repo URL, a Devpost project/),
      "https://github.com/builder/puck-tracker",
    );
    await user.click(screen.getByRole("button", { name: "Add to record" }));
    await screen.findByDisplayValue("puck-tracker");

    await user.click(screen.getByRole("button", { name: "Keep this record" }));

    // Claim step: handle + credentials.
    expect(
      await screen.findByRole("heading", { name: "Keep this record" }),
    ).toBeInTheDocument();

    await user.type(screen.getByLabelText("Your handle"), "mybuilder");
    await user.type(screen.getByLabelText("Email"), "builder@example.com");
    await user.type(screen.getByLabelText("Password"), "Password1");

    await waitFor(() => {
      expect(
        screen.getByRole("button", { name: "Claim & save privately" }),
      ).toBeEnabled();
    });
    await user.click(
      screen.getByRole("button", { name: "Claim & save privately" }),
    );

    await waitFor(() => {
      expect(authMocks.signUp).toHaveBeenCalledWith(
        "builder@example.com",
        "Password1",
        {},
      );
    });

    // The record saves in one pass: builder + lead work via POST /api/builder.
    await waitFor(() => {
      const builderPost = (
        global.fetch as ReturnType<typeof vi.fn>
      ).mock.calls.find(
        ([requestUrl, init]) =>
          requestUrl.toString().endsWith("/api/builder") &&
          (init as RequestInit | undefined)?.method === "POST",
      );
      expect(builderPost).toBeDefined();
      const body = String((builderPost![1] as RequestInit).body);
      expect(body).toContain('"handle":"mybuilder"');
      expect(body).toContain("puck-tracker");
    });

    await waitFor(() => {
      expect(navigationMocks.push).toHaveBeenCalledWith("/app/proj-1");
    });
  }, 30_000);
});
