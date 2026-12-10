import { render, screen, waitFor } from "@testing-library/react";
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
      path.includes("agent-keys")
        ? Response.json({ keys: [] })
        : Response.json({ builder }),
    ),
  );
});
it("lays Profile, Account, Your agents, Alerts and Delete account down one column, with no tabs", async () => {
  render(<SettingsPage />);
  expect(await screen.findByText("owner@test.local")).toBeVisible();
  expect(
    screen
      .getAllByRole("heading", { level: 2 })
      .map((heading) => heading.textContent),
  ).toEqual(["Profile", "Account", "Your agents", "Alerts", "Delete account"]);
  expect(
    screen.queryByRole("navigation", { name: "Settings sections" }),
  ).toBeNull();
  expect(screen.queryByText("Vouch policy")).not.toBeInTheDocument();
});
it("lands old links to Connections and Sources on Your agents", async () => {
  window.history.replaceState(null, "", "/app/settings#sources");
  render(<SettingsPage />);
  await screen.findByText("owner@test.local");
  expect(state.replace).not.toHaveBeenCalled();
  expect(window.location.hash).toBe("#agents");
});
it.each(["privacy", "vouches"])(
  "opens Account for old #%s links",
  async (hash) => {
    window.history.replaceState(null, "", `/app/settings#${hash}`);
    render(<SettingsPage />);
    expect(await screen.findByText("owner@test.local")).toBeVisible();
    expect(state.replace).not.toHaveBeenCalled();
    expect(window.location.hash).toBe("#account");
    await waitFor(() =>
      expect(Element.prototype.scrollIntoView).toHaveBeenCalled(),
    );
  },
);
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
  expect(await screen.findByText(/once public pages open/)).toBeVisible();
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
  expect(screen.queryByText(/once public pages open/)).toBeNull();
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
