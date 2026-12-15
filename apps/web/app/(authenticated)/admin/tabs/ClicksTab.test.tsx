import { render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { ClicksTab } from "./ClicksTab";

import { summarizeOutboundClicks } from "@/lib/outboundClickReport";
import {
  mockAuthSignedIn,
  mockAuthSignedOut,
} from "@/test/setup/firebase-mocks";

const report = summarizeOutboundClicks({
  docs: [
    {
      kind: "job",
      listingId: "acme-engineer",
      organization: "Acme",
      date: "2026-10-18",
      count: 3,
      targets: { apply: 2, source: 1 },
    },
    {
      kind: "event",
      listingId: "build-night",
      organization: "Makers",
      date: "2026-10-17",
      count: 1,
      targets: { apply: 1 },
    },
  ],
  since: "2026-10-16",
  until: "2026-10-18",
});

afterEach(() => mockAuthSignedOut());

beforeEach(() => {
  mockAuthSignedIn();
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => Response.json({ ok: true, data: report })),
  );
});

it("reads back clicks per day and the most-followed listings", async () => {
  render(<ClicksTab />);
  expect(await screen.findByText(/clicks from 2026-10-16/u)).toHaveTextContent(
    "4 clicks from 2026-10-16",
  );
  expect(screen.getByText("2026-10-17: 1 click")).toBeInTheDocument();
  expect(screen.getByRole("cell", { name: "2026-10-18" })).toBeVisible();
  expect(screen.getByRole("link", { name: "acme-engineer" })).toHaveAttribute(
    "href",
    "/jobs/acme-engineer",
  );
  expect(screen.getByText(/3 clicks \(2 apply, 1 source\)/u)).toBeVisible();
  expect(fetch).toHaveBeenCalledWith(
    "/api/admin/outbound-clicks",
    expect.objectContaining({ headers: expect.any(Object) }),
  );
});

it("offers a retry when the read fails", async () => {
  vi.mocked(fetch).mockResolvedValueOnce(new Response(null, { status: 500 }));
  render(<ClicksTab />);
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Unable to load outbound clicks. Refresh to try again.",
  );
  expect(screen.getByRole("button", { name: "Try again" })).toBeVisible();
});
