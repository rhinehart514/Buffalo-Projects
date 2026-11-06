import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { AnchorHTMLAttributes } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { SpaceManagementDetail } from "./screen";

const mocks = vi.hoisted(() => ({ getIdToken: vi.fn() }));
vi.mock("@/lib/http/getIdToken", () => ({ getIdToken: mocks.getIdToken }));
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

// oxlint-disable-next-line anti-slop/no-unknown-parameters -- The response helper serializes both valid and malformed test fixtures.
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

  it("keeps empty requests and advanced controls out of the default view", async () => {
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
    expect(screen.queryByText("No Space requests.")).not.toBeInTheDocument();
    expect(screen.getByLabelText("Allowed origins")).not.toBeVisible();
    expect(screen.getByRole("button", { name: "Publish" })).toBeEnabled();

    const user = userEvent.setup();
    await user.click(
      screen.getByRole("button", { name: "Open request inbox" }),
    );
    expect(screen.getByText("No Space requests.")).toBeInTheDocument();
  });

  it("keeps editing available when requests fail and retries without discarding edits", async () => {
    let requestsAvailable = false;
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockImplementation((input: RequestInfo | URL) =>
          String(input).endsWith("/requests")
            ? requestsAvailable
              ? json({ requests: [] })
              : json({ error: "unavailable" }, 503)
            : json(payload),
        ),
    );
    render(<SpaceManagementDetail spaceId="space:studio" />);
    const user = userEvent.setup();
    expect(
      await screen.findByRole("button", { name: "Retry requests" }),
    ).toBeVisible();
    expect(screen.queryByText("No Space requests.")).not.toBeInTheDocument();
    await user.type(screen.getByLabelText("Name"), " edited");
    requestsAvailable = true;
    await user.click(screen.getByRole("button", { name: "Retry requests" }));
    expect(await screen.findByText("No Space requests.")).toBeInTheDocument();
    expect(screen.getByLabelText("Name")).toHaveValue("Studio edited");
  });

  it("leads with the first publication blocker", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockImplementation((input: RequestInfo | URL) =>
        String(input).endsWith("/requests")
          ? json({ requests: [] })
          : json({
              ...payload,
              publication: {
                ready: false,
                missing: ["operator acceptance", "displayName authorship"],
                reasons: [
                  "An operator must explicitly accept the Space relationship.",
                  "The published name needs an author and effective date.",
                ],
              },
            }),
      ),
    );
    render(<SpaceManagementDetail spaceId="space:studio" />);

    expect(
      await screen.findByRole("heading", {
        name: "Resolve operator acceptance",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/must explicitly accept the Space relationship/i),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Confirm as operator steward" }),
    ).toBeEnabled();
    expect(screen.queryByRole("button", { name: "Publish" })).toBeNull();
  });

  it("submits the controlled operator-acceptance transition", async () => {
    const blockedPayload = {
      ...payload,
      publication: {
        ready: false,
        missing: ["operator acceptance"],
        reasons: ["An operator must explicitly accept the Space relationship."],
      },
    };
    const fetchMock = vi
      .fn()
      .mockImplementation((input: RequestInfo | URL, init?: RequestInit) => {
        if (init?.method === "POST") {
          return json({ accepted: true });
        }
        return String(input).endsWith("/requests")
          ? json({ requests: [] })
          : json(blockedPayload);
      });
    vi.stubGlobal("fetch", fetchMock);
    render(<SpaceManagementDetail spaceId="space:studio" />);
    const user = userEvent.setup();

    await user.click(
      await screen.findByRole("button", {
        name: "Confirm as operator steward",
      }),
    );

    await waitFor(() =>
      expect(fetchMock).toHaveBeenCalledWith(
        "/api/manage/spaces/space%3Astudio/operator-acceptance",
        expect.objectContaining({ method: "POST" }),
      ),
    );
  });

  it("moves an approved operator steward from confirmation into management", async () => {
    let accepted = false;
    const fetchMock = vi
      .fn()
      .mockImplementation((input: RequestInfo | URL, init?: RequestInit) => {
        if (init?.method === "POST") {
          accepted = true;
          return json({ accepted: true, role: "manager" });
        }
        if (String(input).endsWith("/requests")) {
          return json({ requests: [] });
        }
        return json({
          ...payload,
          role: accepted ? "manager" : "operator-steward",
        });
      });
    vi.stubGlobal("fetch", fetchMock);
    render(<SpaceManagementDetail spaceId="space:studio" />);
    const user = userEvent.setup();

    expect(
      await screen.findByRole("heading", { name: "Relationship to confirm" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Save public facts" }),
    ).toBeNull();

    await user.click(
      screen.getByRole("button", { name: "Accept operator relationship" }),
    );

    expect(
      await screen.findByRole("button", { name: "Save public facts" }),
    ).toBeEnabled();
    expect(
      screen.queryByRole("button", { name: "Accept operator relationship" }),
    ).toBeNull();
  });

  it("renders a service grant as a readable projection without operator controls", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      json({
        ...payload,
        role: "service",
        space: {
          ...payload.space,
          authoredDescription: "A private draft description.",
          publicAccessSummary: "Contact the operator.",
        },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);
    render(<SpaceManagementDetail spaceId="space:studio" />);

    expect(
      await screen.findByText("Read-only private projection · revision 3"),
    ).toBeInTheDocument();
    expect(screen.getByText("A private draft description.")).toBeVisible();
    expect(screen.getByText("Contact the operator.")).toBeVisible();
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.queryByText("Access requests")).toBeNull();
    expect(screen.queryByText("Advanced")).toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("preserves capabilities and reports incomplete input instead of filtering it", async () => {
    const fetchMock = vi.fn().mockImplementation((input: RequestInfo | URL) =>
      String(input).endsWith("/requests")
        ? json({ requests: [] })
        : json({
            ...payload,
            space: {
              ...payload.space,
              publicCapabilities: [
                {
                  id: "workshop",
                  name: "Workshop",
                  description: "A room for practical work.",
                },
              ],
            },
          }),
    );
    vi.stubGlobal("fetch", fetchMock);
    render(<SpaceManagementDetail spaceId="space:studio" />);
    const user = userEvent.setup();

    await user.click(
      await screen.findByRole("button", { name: "Add capability" }),
    );
    await user.click(screen.getByRole("button", { name: "Save public facts" }));

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Complete or remove capability 2 before saving. No changes were saved.",
    );
    expect(screen.getByDisplayValue("Workshop")).toBeInTheDocument();
    expect(
      fetchMock.mock.calls.some(([, init]) => init?.method === "PATCH"),
    ).toBe(false);
  });

  it("keeps withdrawal in Advanced after publication", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockImplementation((input: RequestInfo | URL) =>
        String(input).endsWith("/requests")
          ? json({ requests: [] })
          : json({
              ...payload,
              space: { ...payload.space, lifecycle: "active" },
            }),
      ),
    );
    render(<SpaceManagementDetail spaceId="space:studio" />);

    expect(
      await screen.findByRole("link", { name: "View public Space" }),
    ).toHaveAttribute("href", "/spaces/studio");
    expect(
      screen.getByRole("button", { name: "Withdraw Space" }),
    ).not.toBeVisible();

    const user = userEvent.setup();
    await user.click(screen.getByText("Advanced", { exact: true }));
    expect(
      screen.getByRole("button", { name: "Withdraw Space" }),
    ).toBeVisible();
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

  it("keeps unsaved edits in place and prevents publishing an older revision", async () => {
    const fetchMock = vi
      .fn()
      .mockImplementation((input: RequestInfo | URL) =>
        String(input).endsWith("/requests")
          ? json({ requests: [] })
          : json(payload),
      );
    vi.stubGlobal("fetch", fetchMock);
    render(<SpaceManagementDetail spaceId="space:studio" />);
    const user = userEvent.setup();
    await user.type(
      await screen.findByLabelText("Description"),
      "Useful new details.",
    );

    expect(screen.getByRole("button", { name: "Publish" })).toBeDisabled();
    expect(
      screen.getByRole("button", { name: "Preview saved Space" }),
    ).toBeDisabled();
    expect(screen.getByRole("status")).toHaveTextContent("unsaved changes");
    expect(screen.getByLabelText("Description")).toHaveValue(
      "Useful new details.",
    );
    expect(
      fetchMock.mock.calls.some(([, init]) => init?.method === "POST"),
    ).toBe(false);
  });
});
