import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type {
  EventSourcePreview,
  EventSourceSubmission,
} from "@/events/sourceContracts";
import { mockAuth, mockUser } from "@/test/setup/firebase-mocks";

import { OrganizationEventSources } from "./OrganizationEventSources";

const URL_INPUT = "https://www3.erie.gov/businesshub/events";

const preview: EventSourcePreview = {
  format: "page",
  feedUrl: URL_INPUT,
  detectedVia:
    "No calendar feed or event data found, so AI reads the page and every field must quote it.",
  aiUnavailable: false,
  events: [
    {
      record: {
        id: "business-law-advice-2026-10-06",
        name: "Business Law Advice at WEDI",
        eventFamily: "Erie County",
        type: "",
        status: "upcoming",
        dateOrCadence: "2026-10-06 12:00 PM to 2:00 PM",
        host: "Erie County",
        venue: "West Side Bazaar",
        audience: "",
        sourceUrl: URL_INPUT,
        imagePath: null,
        imageAlt: null,
        imageSourceUrl: null,
        startDate: "2026-10-06",
        isRecurring: true,
        feedId: "source-abc123",
      },
      evidence: {
        name: "Business Law Advice at WEDI",
        date: "every first Tuesday of the month",
      },
    },
  ],
  rejected: ["Founder Pitch Night: name is not quoted from the page"],
  pastCount: 0,
  cancelledCount: 0,
  outOfScopeCount: 0,
};

const submitted: EventSourceSubmission = {
  feed: {
    id: "source-abc123",
    organization: "Erie County",
    format: "page",
    url: URL_INPUT,
    allowedHosts: ["www3.erie.gov"],
    scope: "wny-or-online",
    relevance: "all",
    defaults: { eventFamily: "Erie County", type: "clinic", audience: "" },
  },
  organizationId: "organization:one",
  submittedUrl: URL_INPUT,
  submittedBy: "person:operator",
  detectedVia: preview.detectedVia,
  previewEventCount: null,
  screening: null,
  status: "pending",
  createdAt: "2026-09-25T12:00:00.000Z",
  updatedAt: "2026-09-25T12:00:00.000Z",
  reviewedAt: null,
  reviewedBy: null,
  reviewReason: null,
};

describe("Organization event sources", () => {
  beforeEach(() => {
    mockAuth.currentUser = {
      ...mockUser,
      getIdToken: vi.fn(async () => "organizer-token"),
    };
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    mockAuth.currentUser = mockUser;
  });

  it("previews quoted AI reads, then submits the source for review", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(Response.json({ ok: true, sources: [] }))
      .mockResolvedValueOnce(Response.json({ ok: true, preview }))
      .mockResolvedValueOnce(
        Response.json({ ok: true, source: submitted }, { status: 201 }),
      );
    vi.stubGlobal("fetch", fetchMock);
    const user = userEvent.setup();

    render(
      <OrganizationEventSources organizationId="organization:one" canSubmit />,
    );
    await user.type(
      screen.getByLabelText("Events page or calendar link"),
      URL_INPUT,
    );
    await user.click(screen.getByRole("button", { name: "Check this link" }));

    expect(
      await screen.findByText("We found 1 upcoming event"),
    ).toBeInTheDocument();
    expect(
      screen.getByText("every first Tuesday of the month"),
    ).toBeInTheDocument();
    expect(screen.getByText("1 not used, with the reason")).toBeInTheDocument();

    await user.type(screen.getByLabelText("What kind of events?"), "clinic");
    await user.click(screen.getByRole("button", { name: "Submit for review" }));

    expect(await screen.findByText("Waiting for review")).toBeInTheDocument();
    expect(fetchMock).toHaveBeenLastCalledWith(
      "/api/manage/organizations/organization%3Aone/event-sources",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({ url: URL_INPUT, type: "clinic", audience: "" }),
      }),
    );
  });

  it("shows the server's reason when a link cannot be read", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValueOnce(Response.json({ ok: true, sources: [] }))
        .mockResolvedValueOnce(
          Response.json(
            {
              ok: false,
              error: "We could not read that link: HTTP 404",
            },
            { status: 422 },
          ),
        ),
    );
    const user = userEvent.setup();

    render(
      <OrganizationEventSources organizationId="organization:one" canSubmit />,
    );
    await user.type(
      screen.getByLabelText("Events page or calendar link"),
      URL_INPUT,
    );
    await user.click(screen.getByRole("button", { name: "Check this link" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "We could not read that link: HTTP 404",
    );
  });
});
