import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it, vi } from "vitest";

import SettingsPage from "../page";

import * as idToken from "@/services/http/getIdToken";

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
const builder = {
  uid: "owner",
  name: "Owner",
  handle: "owner",
  oneLiner: "Makes maps",
  email: "owner@test.local",
};
const preview = {
  projectsDeleted: 3,
  projectsLeft: 0,
  agentKeys: 2,
  savedItems: 5,
  savedSearches: 0,
  follows: 0,
  teamsDeleted: 0,
  teamsLeft: 0,
  organizationRequests: 0,
  shareLinks: 0,
  emailSignups: 0,
  signInLinks: 0,
};
beforeEach(() => {
  vi.clearAllMocks();
  vi.spyOn(idToken, "getIdToken").mockResolvedValue("token");
  // jsdom lays nothing out, so it has no scrolling to a section.
  Element.prototype.scrollIntoView = vi.fn();
  window.history.replaceState(null, "", "/app/settings");
  vi.stubGlobal(
    "fetch",
    vi.fn(async (path: string) =>
      path.includes("agent-keys")
        ? Response.json({ keys: [] })
        : path.includes("/me/deletion")
          ? Response.json(preview)
          : Response.json({ builder }),
    ),
  );
});
it("lays Profile, Account, Agents, Saved searches and Delete account down one column, with no tabs", async () => {
  render(<SettingsPage />);
  expect(await screen.findByText("owner@test.local")).toBeVisible();
  expect(
    screen
      .getAllByRole("heading", { level: 2 })
      .map((heading) => heading.textContent),
  ).toEqual([
    "Profile",
    "Account",
    "Agents",
    "Saved searches",
    "Delete account",
  ]);
  expect(screen.getByRole("link", { name: "Open Agents" })).toHaveAttribute(
    "href",
    "/agents",
  );
  expect(
    screen.queryByRole("navigation", { name: "Settings sections" }),
  ).toBeNull();
  expect(screen.queryByText("Vouch policy")).not.toBeInTheDocument();
});
it("drops the last person's settings when someone else signs in, even if theirs don't load", async () => {
  const view = render(<SettingsPage />);
  expect(await screen.findByText("owner@test.local")).toBeVisible();
  const before = state.user;
  state.user = { uid: "next", email: "next@test.local" };
  vi.stubGlobal(
    "fetch",
    vi.fn(() => Promise.reject(new Error("Offline"))),
  );
  view.rerender(<SettingsPage />);
  expect(screen.queryByText("owner@test.local")).toBeNull();
  expect(await screen.findByRole("alert")).toBeVisible();
  expect(screen.queryByText("owner@test.local")).toBeNull();
  state.user = before;
});
it.each(["agents", "sources", "assistant-key"])(
  "sends old #%s links to Agents, where agents moved",
  async (hash) => {
    window.history.replaceState(null, "", `/app/settings#${hash}`);
    render(<SettingsPage />);
    await waitFor(() => expect(state.replace).toHaveBeenCalledWith("/agents"));
  },
);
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
  expect(await screen.findByRole("button", { name: "Turn off" })).toBeVisible();
  // A stored page choice does nothing, so no line offers to clear it.
  expect(screen.queryByText("Your page")).toBeNull();
  expect(screen.queryByRole("button", { name: "Clear it" })).toBeNull();
});
it.each(["public", "link", "something-old"])(
  "never links to a page or offers to share it when %s is stored",
  async (privacy) => {
    vi.mocked(fetch).mockImplementation(async () =>
      Response.json({ builder: { ...builder, privacy } }),
    );
    render(<SettingsPage />);
    expect(await screen.findByText("owner@test.local")).toBeVisible();
    expect(screen.queryByRole("link", { name: "/b/owner" })).toBeNull();
    expect(screen.queryByText(/anyone|public page/i)).toBeNull();
  },
);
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
it("names what deleting removes, and the confirm needs a box that repeats the count", async () => {
  const user = userEvent.setup();
  render(<SettingsPage />);
  expect(
    await screen.findByText(
      "Erases 3 projects, 5 saved items and your profile, for good. 2 agent keys stop working.",
    ),
  ).toBeVisible();
  await user.click(screen.getByRole("button", { name: "Delete everything" }));
  const dialog = await screen.findByRole("dialog");
  const erase = screen.getByRole("button", { name: "Delete forever" });
  expect(erase).toBeDisabled();
  expect(dialog).toHaveTextContent("Erases 3 projects, 5 saved items");
  await user.click(
    screen.getByRole("checkbox", {
      name: "I understand my 3 projects will be deleted",
    }),
  );
  expect(erase).toBeEnabled();
  await user.click(erase);
  const deletes = vi
    .mocked(fetch)
    .mock.calls.filter(([, init]) => init?.method === "DELETE");
  expect(deletes).toHaveLength(1);
  expect(new Headers(deletes[0]?.[1]?.headers).get("X-Confirm-Delete")).toBe(
    "owner",
  );
});
