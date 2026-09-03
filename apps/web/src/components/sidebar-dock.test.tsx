import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  pathname: "/admin",
  idToken: "sidebar-token" as string | null,
  setBuilderHandle: vi.fn(),
  user: {
    uid: "builder-1",
    email: "jordan@example.com",
    displayName: "Jordan",
    photoURL: null,
    emailVerified: true,
  },
  signOut: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  usePathname: () => mocks.pathname,
}));

vi.mock("@/lib/getIdToken", () => ({
  getIdToken: vi.fn(async () => mocks.idToken),
}));

vi.mock("@/stores/authStore", () => {
  const authState = {
    user: mocks.user,
    signOut: mocks.signOut,
    setBuilderHandle: mocks.setBuilderHandle,
  };
  return {
    useAuthStore: Object.assign(
      <T,>(selector: (state: typeof authState) => T): T => selector(authState),
      { getState: () => authState },
    ),
  };
});

import { AuthenticatedNavigation } from "./sidebar-dock";

describe("AuthenticatedNavigation", () => {
  beforeEach(() => {
    mocks.idToken = "sidebar-token";
    mocks.setBuilderHandle.mockClear();
  });

  it("shares one Builder and Projects read across desktop and mobile navigation", async () => {
    const fetchMock = vi.fn((input: RequestInfo | URL) => {
      const url = input.toString();
      if (url === "/api/builder") {
        return Promise.resolve(
          Response.json({
            builder: {
              uid: "builder-1",
              handle: "jordan",
              name: "Jordan",
              email: "jordan@example.com",
              privacy: "private",
            },
          }),
        );
      }
      if (url === "/api/builder/projects") {
        return Promise.resolve(
          Response.json({
            projects: [
              {
                id: "project-1",
                title: "Neighborhood tools",
                privacy: "private",
                lastActiveAt: "2026-08-30T12:00:00.000Z",
              },
            ],
          }),
        );
      }
      return Promise.resolve(new Response(null, { status: 404 }));
    });
    vi.stubGlobal("fetch", fetchMock);

    render(<AuthenticatedNavigation />);

    expect(await screen.findByText("Neighborhood tools")).toBeInTheDocument();
    expect(
      screen.getByRole("navigation", { name: "Mobile navigation" }),
    ).toBeInTheDocument();
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
    expect(fetchMock).toHaveBeenCalledWith("/api/builder", {
      headers: { Authorization: "Bearer sidebar-token" },
    });
    expect(fetchMock).toHaveBeenCalledWith("/api/builder/projects", {
      headers: { Authorization: "Bearer sidebar-token" },
    });
    expect(
      screen
        .getByRole("navigation", { name: "Mobile navigation" })
        .querySelector('a[href="/app/profile-preview"]'),
    ).toBeInTheDocument();
  });

  it.each([
    ["public", "/b/jordan", "View your Profile"],
    ["private", "/app/profile-preview", "View your Profile"],
  ] as const)(
    "routes the %s Profile consistently from desktop and mobile",
    async (privacy, expectedHref, desktopLabel) => {
      const user = userEvent.setup();
      vi.stubGlobal(
        "fetch",
        vi.fn((input: RequestInfo | URL) => {
          const url = input.toString();
          if (url === "/api/builder") {
            return Promise.resolve(
              Response.json({
                builder: {
                  uid: "builder-1",
                  handle: "jordan",
                  name: "Jordan",
                  email: "jordan@example.com",
                  privacy,
                },
              }),
            );
          }
          if (url === "/api/builder/projects") {
            return Promise.resolve(Response.json({ projects: [] }));
          }
          return Promise.resolve(new Response(null, { status: 404 }));
        }),
      );

      render(<AuthenticatedNavigation />);

      const mobile = screen.getByRole("navigation", {
        name: "Mobile navigation",
      });
      await waitFor(() =>
        expect(
          mobile.querySelector(`a[href="${expectedHref}"]`),
        ).toBeInTheDocument(),
      );
      await user.click(screen.getByRole("button", { name: "Account menu" }));
      expect(screen.getByRole("link", { name: desktopLabel })).toHaveAttribute(
        "href",
        expectedHref,
      );
    },
  );

  it("uses the authenticated tokenized URL for link-only Profile navigation", async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn((input: RequestInfo | URL) => {
      const url = input.toString();
      if (url === "/api/builder") {
        return Promise.resolve(
          Response.json({
            builder: {
              uid: "builder-1",
              handle: "jordan",
              name: "Jordan",
              email: "jordan@example.com",
              privacy: "link",
            },
          }),
        );
      }
      if (url === "/api/builder/projects") {
        return Promise.resolve(Response.json({ projects: [] }));
      }
      if (url === "/api/builder/me/privacy") {
        return Promise.resolve(
          Response.json({ privacy: "link", shareToken: "owner-token" }),
        );
      }
      return Promise.resolve(new Response(null, { status: 404 }));
    });
    vi.stubGlobal("fetch", fetchMock);

    render(<AuthenticatedNavigation />);

    const tokenizedHref = "/b/jordan?token=owner-token";
    const mobile = screen.getByRole("navigation", {
      name: "Mobile navigation",
    });
    await waitFor(() =>
      expect(
        mobile.querySelector(`a[href="${tokenizedHref}"]`),
      ).toBeInTheDocument(),
    );
    await user.click(screen.getByRole("button", { name: "Account menu" }));
    expect(
      screen.getByRole("link", { name: "View your Profile" }),
    ).toHaveAttribute("href", tokenizedHref);
    expect(fetchMock).toHaveBeenCalledWith("/api/builder/me/privacy", {
      headers: { Authorization: "Bearer sidebar-token" },
    });
  });

  it("falls back to Profile settings when the owner token cannot be confirmed", async () => {
    const user = userEvent.setup();
    vi.stubGlobal(
      "fetch",
      vi.fn((input: RequestInfo | URL) => {
        const url = input.toString();
        if (url === "/api/builder") {
          return Promise.resolve(
            Response.json({
              builder: {
                uid: "builder-1",
                handle: "jordan",
                name: "Jordan",
                email: "jordan@example.com",
                privacy: "link",
              },
            }),
          );
        }
        if (url === "/api/builder/projects") {
          return Promise.resolve(Response.json({ projects: [] }));
        }
        return Promise.resolve(new Response(null, { status: 503 }));
      }),
    );

    render(<AuthenticatedNavigation />);

    const settingsHref = "/app/settings#profile";
    const mobile = screen.getByRole("navigation", {
      name: "Mobile navigation",
    });
    await waitFor(() =>
      expect(
        mobile.querySelector(`a[href="${settingsHref}"]`),
      ).toBeInTheDocument(),
    );
    await user.click(screen.getByRole("button", { name: "Account menu" }));
    expect(
      screen.getByRole("link", { name: "Profile unavailable" }),
    ).toHaveAttribute("href", settingsHref);
  });

  it("does not trust a token returned for a different privacy mode", async () => {
    const user = userEvent.setup();
    vi.stubGlobal(
      "fetch",
      vi.fn((input: RequestInfo | URL) => {
        const url = input.toString();
        if (url === "/api/builder") {
          return Promise.resolve(
            Response.json({
              builder: {
                uid: "builder-1",
                handle: "jordan",
                name: "Jordan",
                email: "jordan@example.com",
                privacy: "link",
              },
            }),
          );
        }
        if (url === "/api/builder/projects") {
          return Promise.resolve(Response.json({ projects: [] }));
        }
        if (url === "/api/builder/me/privacy") {
          return Promise.resolve(
            Response.json({ privacy: "private", shareToken: "stale-token" }),
          );
        }
        return Promise.resolve(new Response(null, { status: 404 }));
      }),
    );

    render(<AuthenticatedNavigation />);

    await user.click(screen.getByRole("button", { name: "Account menu" }));
    expect(
      await screen.findByRole("link", { name: "Profile unavailable" }),
    ).toHaveAttribute("href", "/app/settings#profile");
    expect(screen.queryByText("stale-token")).not.toBeInTheDocument();
  });

  it("routes an account without a Builder to Profile setup", async () => {
    const user = userEvent.setup();
    vi.stubGlobal(
      "fetch",
      vi.fn((input: RequestInfo | URL) =>
        Promise.resolve(
          input.toString() === "/api/builder"
            ? Response.json({ builder: null })
            : Response.json({ projects: [] }),
        ),
      ),
    );

    render(<AuthenticatedNavigation />);

    await user.click(screen.getByRole("button", { name: "Account menu" }));
    expect(
      await screen.findByRole("link", { name: "Set up Profile" }),
    ).toHaveAttribute("href", "/app/settings#profile");
  });

  it("surfaces an authentication failure without attempting a public Profile URL", async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn();
    mocks.idToken = null;
    vi.stubGlobal("fetch", fetchMock);

    render(<AuthenticatedNavigation />);

    await user.click(screen.getByRole("button", { name: "Account menu" }));
    expect(
      await screen.findByRole("link", { name: "Profile unavailable" }),
    ).toHaveAttribute("href", "/app/settings#profile");
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
