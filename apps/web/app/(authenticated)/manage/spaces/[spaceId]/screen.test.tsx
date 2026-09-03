import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { AnchorHTMLAttributes } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { SpaceManagementDetail } from "./screen";

const mocks = vi.hoisted(() => ({ getIdToken: vi.fn() }));
vi.mock("@/lib/getIdToken", () => ({ getIdToken: mocks.getIdToken }));
vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    ...props
  }: AnchorHTMLAttributes<HTMLAnchorElement>) => (
    <a href={String(href)} {...props}>
      {children}
    </a>
  ),
}));

const payload = {
  space: {
    id: "space:studio",
    slug: "studio",
    displayName: "Studio",
    placeId: "place:studio",
    lifecycle: "draft",
    operatorOrganizationIds: ["organization:operator"],
    authoredDescription: null,
    canonicalWebsite: null,
    publicAccessSummary: null,
    publicCapabilities: [],
    publicAvailability: null,
    cohortRequests: "closed",
    allowedEmbedOrigins: [],
    revision: 3,
  },
  role: "owner",
  publication: { ready: true, missing: [], reasons: [] },
};

function json(value: unknown, status = 200) {
  return new Response(JSON.stringify(value), {
    status,
    headers: { "content-type": "application/json" },
  });
}

describe("Space operator console", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    mocks.getIdToken.mockResolvedValue("token");
  });

  it("renders empty controls and an empty request inbox", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockImplementation((input: RequestInfo | URL) =>
          String(input).endsWith("/requests")
            ? json({ requests: [] })
            : json(payload),
        ),
    );
    render(<SpaceManagementDetail spaceId="space:studio" />);

    expect(screen.getByText("Loading Space controls…")).toBeInTheDocument();
    expect(
      await screen.findByRole("heading", { name: "Studio" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText("No public capabilities listed."),
    ).toBeInTheDocument();
    expect(screen.getByText("No Space requests.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Publish" })).toBeEnabled();
  });

  it("shows an unavailable state without revealing whether a grant exists", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(json({ error: "Space not found" }, 404)),
    );
    render(<SpaceManagementDetail spaceId="space:unknown" />);

    expect(
      await screen.findByRole("heading", { name: "Space unavailable" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent(
      "unavailable or you do not manage it",
    );
  });

  it("turns an optimistic publication conflict into a reload state", async () => {
    const fetchMock = vi
      .fn()
      .mockImplementation((input: RequestInfo | URL, init?: RequestInit) => {
        if (init?.method === "POST") {
          return json({ error: "conflict" }, 409);
        }
        return String(input).endsWith("/requests")
          ? json({ requests: [] })
          : json(payload);
      });
    vi.stubGlobal("fetch", fetchMock);
    render(<SpaceManagementDetail spaceId="space:studio" />);
    const user = userEvent.setup();

    await user.click(await screen.findByRole("button", { name: "Publish" }));

    await waitFor(() =>
      expect(screen.getByText(/copy is stale/i)).toBeInTheDocument(),
    );
    expect(
      screen.getByRole("button", { name: "Reload current record" }),
    ).toBeInTheDocument();
  });
});
