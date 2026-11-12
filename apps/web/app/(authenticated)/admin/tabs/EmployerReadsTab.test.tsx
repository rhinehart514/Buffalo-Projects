import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { EmployerReadsTab } from "./EmployerReadsTab";

import {
  mockAuthSignedIn,
  mockAuthSignedOut,
} from "@/test/setup/firebase-mocks";

const report = {
  employers: [
    {
      organizationSlug: "moog",
      organizationName: "Moog",
      waiting: 3,
      answered: 1,
    },
  ],
  reads: [
    {
      id: "a".repeat(64),
      organizationSlug: "moog",
      organizationName: "Moog",
      recipientEmail: "jane@moog.com",
      status: "opened",
      domain: "same",
      asked: 8,
      published: 0,
      createdAt: "2026-11-09T15:00:00.000Z",
      firstOpenedAt: "2026-11-10T09:00:00.000Z",
    },
    {
      id: "b".repeat(64),
      organizationSlug: "kaleida",
      organizationName: "Kaleida",
      recipientEmail: "pat@gmail.com",
      status: "published",
      domain: "different",
      asked: 8,
      published: 5,
      createdAt: "2026-11-08T15:00:00.000Z",
      firstOpenedAt: null,
    },
    {
      id: "c".repeat(64),
      organizationSlug: "wegmans",
      organizationName: "Wegmans",
      recipientEmail: "old@wegmans.com",
      status: "revoked",
      domain: "unknown",
      asked: 2,
      published: 0,
      createdAt: "2026-10-01T15:00:00.000Z",
      firstOpenedAt: null,
    },
  ],
};

beforeEach(() => {
  mockAuthSignedIn();
  vi.stubGlobal(
    "fetch",
    vi.fn((path: string, init?: RequestInit) => {
      if (init?.method === "POST" && path.endsWith("/revoke")) {
        return Promise.resolve(Response.json({ revoked: true }));
      }
      if (init?.method === "POST") {
        return Promise.resolve(
          Response.json(
            { url: "https://bp.test/ask/abc", asked: 8, optional: 4 },
            { status: 201 },
          ),
        );
      }
      return Promise.resolve(Response.json(report));
    }),
  );
});
afterEach(() => mockAuthSignedOut());

it("shows who is waiting as counts, and where each link got to", async () => {
  render(<EmployerReadsTab />);
  const links = await screen.findByRole("region", { name: "Links" });
  expect(within(links).getByText("Opened")).toBeVisible();
  expect(within(links).getByText("Published")).toBeVisible();
  expect(within(links).getByText("5 published")).toBeVisible();
  expect(within(links).getByText(/email on the site’s domain/u)).toBeVisible();
  expect(within(links).getByText(/email on another domain/u)).toBeVisible();
  expect(within(links).getAllByRole("button", { name: "Revoke" })).toHaveLength(
    2,
  );
  expect(
    screen.getByRole("region", { name: "Waiting to hear" }),
  ).toHaveTextContent("Moog");
});

it("makes a link, shows it once to copy, and sends nothing", async () => {
  render(<EmployerReadsTab />);
  await screen.findByRole("region", { name: "Links" });
  const make = screen.getByRole("button", { name: "Make a link" });
  expect(make).toBeDisabled();
  fireEvent.click(screen.getByRole("button", { name: "Use" }));
  expect(screen.getByLabelText("Organization address")).toHaveValue("moog");
  fireEvent.change(screen.getByLabelText("Recipient email"), {
    target: { value: "jane@moog.com" },
  });
  fireEvent.click(make);
  expect(await screen.findByLabelText("Link to send")).toHaveValue(
    "https://bp.test/ask/abc",
  );
  expect(
    screen.getByText("8 asked, 4 more if they have a minute"),
  ).toBeVisible();
  const post = vi
    .mocked(fetch)
    .mock.calls.find(([, init]) => init?.method === "POST");
  expect(JSON.parse(String(post?.[1]?.body))).toEqual({
    organizationSlug: "moog",
    recipientEmail: "jane@moog.com",
  });
});

it("revokes a link", async () => {
  render(<EmployerReadsTab />);
  const links = await screen.findByRole("region", { name: "Links" });
  fireEvent.click(within(links).getAllByRole("button", { name: "Revoke" })[0]!);
  await waitFor(() =>
    expect(fetch).toHaveBeenCalledWith(
      `/api/admin/employer-reads/${"a".repeat(64)}/revoke`,
      expect.objectContaining({ method: "POST" }),
    ),
  );
});

it("says why a link could not be made", async () => {
  render(<EmployerReadsTab />);
  await screen.findByRole("region", { name: "Links" });
  vi.mocked(fetch).mockImplementationOnce(() =>
    Promise.resolve(
      Response.json({ error: "No such organization." }, { status: 404 }),
    ),
  );
  fireEvent.change(screen.getByLabelText("Organization address"), {
    target: { value: "nobody" },
  });
  fireEvent.change(screen.getByLabelText("Recipient email"), {
    target: { value: "a@b.co" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Make a link" }));
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "No such organization.",
  );
});
