import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it, vi } from "vitest";

import SettingsPage from "../page";

import { PublicPagesOpen } from "@/profile/ProfileShell";

const state = vi.hoisted(() => ({
  user: { uid: "owner", email: "owner@test.local" },
  loading: false,
  replace: vi.fn(),
}));
vi.mock("@/stores/authStore", () => ({
  useAuthStore: (selector: (s: typeof state) => unknown) => selector(state),
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: state.replace }),
}));
vi.mock("@/lib/http/getIdToken", () => ({ getIdToken: async () => "token" }));
const builder = {
  uid: "owner",
  name: "Owner",
  handle: "owner",
  oneLiner: "Makes maps",
  email: "owner@test.local",
};
beforeEach(() => {
  vi.clearAllMocks();
  // jsdom lays nothing out, so it has no scrolling to a section.
  Element.prototype.scrollIntoView = vi.fn();
  window.history.replaceState(null, "", "/app/settings");
  vi.stubGlobal(
    "fetch",
    vi.fn(async (path: string) =>
      path.includes("vouch")
        ? Response.json({ tokens: [], vouches: [] })
        : Response.json({ builder }),
    ),
  );
});
it("lays Profile, Account, Alerts and Delete account down one column, with no tabs", async () => {
  render(<SettingsPage />);
  expect(await screen.findByText("owner@test.local")).toBeVisible();
  expect(
    screen
      .getAllByRole("heading", { level: 2 })
      .map((heading) => heading.textContent),
  ).toEqual(["Profile", "Account", "Alerts", "Delete account"]);
  expect(
    screen.queryByRole("navigation", { name: "Settings sections" }),
  ).toBeNull();
  expect(screen.queryByText("Vouch policy")).not.toBeInTheDocument();
});
it("sends old links to Connections on to Sources", async () => {
  window.history.replaceState(null, "", "/app/settings#sources");
  render(<SettingsPage />);
  await screen.findByText("owner@test.local");
  expect(state.replace).toHaveBeenCalledWith("/app/sources");
});
it.each(["privacy"])("opens Account for old #%s links", async (hash) => {
  window.history.replaceState(null, "", `/app/settings#${hash}`);
  render(<SettingsPage />);
  expect(await screen.findByText("owner@test.local")).toBeVisible();
  expect(state.replace).not.toHaveBeenCalled();
  expect(window.location.hash).toBe("#account");
  expect(Element.prototype.scrollIntoView).toHaveBeenCalled();
});
it("edits your name and one line right here, never on the closed page", async () => {
  const user = userEvent.setup();
  render(<SettingsPage />);
  const line = await screen.findByRole("textbox", { name: "One line" });
  expect(line).toHaveValue("Makes maps");
  expect(screen.getByRole("textbox", { name: "Name" })).toHaveValue("Owner");
  expect(screen.queryByRole("link", { name: "Edit on your page" })).toBeNull();
  expect(screen.getByRole("button", { name: "Save" })).toBeDisabled();
  await user.clear(line);
  await user.type(line, "Makes maps of Buffalo");
  await user.click(screen.getByRole("button", { name: "Save" }));
  const bodies = vi
    .mocked(fetch)
    .mock.calls.filter(([, init]) => init?.method === "PUT")
    .map(([, init]) => JSON.parse(String(init?.body)));
  expect(bodies).toEqual([{ oneLiner: "Makes maps of Buffalo" }]);
});
it("saves a new handle on its own", async () => {
  const user = userEvent.setup();
  render(<SettingsPage />);
  const handle = await screen.findByRole("textbox", { name: "Handle" });
  await user.clear(handle);
  await user.type(handle, "ada");
  await user.click(screen.getByRole("button", { name: "Save" }));
  const bodies = vi
    .mocked(fetch)
    .mock.calls.filter(([, init]) => init?.method === "PUT")
    .map(([, init]) => JSON.parse(String(init?.body)));
  expect(bodies).toEqual([{ handle: "ada" }]);
});
it("shows no Vouches to someone with nothing to manage", async () => {
  render(<SettingsPage />);
  await screen.findByText("owner@test.local");
  expect(
    screen.queryByRole("heading", { name: "Vouches" }),
  ).not.toBeInTheDocument();
});
it("keeps vouches reachable for someone who has one", async () => {
  vi.mocked(fetch).mockImplementation(async (path) =>
    String(path).includes("vouch")
      ? Response.json({
          tokens: [],
          vouches: [],
          ...(String(path).includes("vouch-tokens")
            ? {
                tokens: [
                  {
                    id: "link-1",
                    token: null,
                    projectId: null,
                    note: null,
                    createdAt: null,
                    expiresAt: null,
                    redeemed: false,
                    revoked: false,
                  },
                ],
              }
            : null),
        })
      : Response.json({ builder }),
  );
  render(<SettingsPage />);
  await screen.findByText("owner@test.local");
  expect(await screen.findByRole("heading", { name: "Vouches" })).toBeVisible();
});
it("only offers to pull back what is already let out", async () => {
  vi.mocked(fetch).mockImplementation(async () =>
    Response.json({
      builder: {
        ...builder,
        privacy: "public",
        discovery: {
          enabled: true,
          allowedOrgTypes: ["mentor"],
          searchableFields: {
            skills: true,
            school: false,
            location: false,
            graduationYear: false,
            metrics: false,
          },
        },
      },
    }),
  );
  render(<SettingsPage />);
  expect(await screen.findByText("Your public page")).toBeVisible();
  expect(screen.getByRole("button", { name: "Keep it private" })).toBeVisible();
  expect(screen.getByRole("button", { name: "Turn off" })).toBeVisible();
});
it("says public pages are closed, and links to no page, while they are", async () => {
  vi.mocked(fetch).mockImplementation(async () =>
    Response.json({ builder: { ...builder, privacy: "public" } }),
  );
  render(<SettingsPage />);
  expect(
    await screen.findByText(/Closed for now, like every public page/),
  ).toBeVisible();
  expect(screen.queryByRole("link", { name: "/b/owner" })).toBeNull();
});
it("links to your own page once public pages are open", async () => {
  vi.mocked(fetch).mockImplementation(async () =>
    Response.json({ builder: { ...builder, privacy: "public" } }),
  );
  render(
    <PublicPagesOpen open>
      <SettingsPage />
    </PublicPagesOpen>,
  );
  expect(await screen.findByRole("link", { name: "/b/owner" })).toHaveAttribute(
    "href",
    "/b/owner",
  );
  expect(screen.queryByText(/Closed for now/)).toBeNull();
  expect(screen.getByRole("button", { name: "Keep it private" })).toBeVisible();
});
it("keeps a failed load retryable instead of presenting account setup", async () => {
  const fetchMock = vi.mocked(fetch);
  fetchMock.mockResolvedValueOnce(Response.json({}, { status: 500 }));
  render(<SettingsPage />);
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Settings couldn’t load",
  );
  await userEvent.click(screen.getByRole("button", { name: "Try again" }));
  expect(await screen.findByText("owner@test.local")).toBeVisible();
});
