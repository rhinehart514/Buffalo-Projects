import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { InboxQueue } from "./InboxQueue";

import type { InboxMessage } from "@/inbox/contracts";
import {
  mockAuthSignedIn,
  mockAuthSignedOut,
} from "@/test/setup/firebase-mocks";

const shared: InboxMessage = {
  id: "a".repeat(64),
  resendEmailId: "find:shared",
  route: {
    kind: "find",
    find: "funding",
    url: "https://www.fund.example.org/apply",
    note: "The deadline moved",
  },
  subject: "Lakeside Seed Fund",
  senderDomain: null,
  authentication: null,
  attachmentCount: 0,
  status: "in_review",
  extractionNote: null,
  content: "Each award is a $5,000 grant.",
  contentExpiresAt: "2026-11-15T12:00:00.000Z",
  candidates: [],
  facts: [{ field: "award", quote: "Each award is a $5,000 grant." }],
  receivedAt: "2026-10-16T12:00:00.000Z",
  updatedAt: "2026-10-16T12:00:00.000Z",
};

afterEach(() => mockAuthSignedOut());

beforeEach(() => {
  mockAuthSignedIn();
  vi.stubGlobal(
    "fetch",
    vi.fn(async (_url: string, init?: RequestInit) =>
      Response.json(
        init?.method === "POST" ? { message: shared } : { messages: [shared] },
      ),
    ),
  );
});

it("shows a shared page's link, quotes and note, and what to add once accepted", async () => {
  const user = userEvent.setup();
  render(<InboxQueue onApproved={() => undefined} />);

  expect(
    await screen.findByRole("link", {
      name: "https://www.fund.example.org/apply",
    }),
  ).toHaveAttribute("href", "https://www.fund.example.org/apply");
  expect(screen.getByText(/Shared funding/u)).toBeVisible();
  expect(screen.getByText(/not checked and never published/u)).toBeVisible();
  expect(
    screen.getByRole("button", { name: "Stop pages from fund.example.org" }),
  ).toBeVisible();

  await user.click(screen.getByRole("button", { name: "Accept" }));
  expect(screen.getByRole("alert")).toHaveTextContent("Record a reason.");

  await user.type(screen.getByLabelText("Reason"), "Open to Erie County");
  await user.click(screen.getByRole("button", { name: "Accept" }));
  expect(await screen.findByRole("status")).toHaveTextContent(
    "Accepted: Lakeside Seed Fund",
  );
  expect(screen.getByText(/funding\/catalog\.json/u)).toBeVisible();
  expect(fetch).toHaveBeenCalledWith(
    `/api/admin/inbox/${shared.id}`,
    expect.objectContaining({
      method: "POST",
      body: JSON.stringify({ action: "accept", reason: "Open to Erie County" }),
    }),
  );
});
