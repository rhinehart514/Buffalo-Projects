import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it, vi } from "vitest";

import SettingsPage from "../page";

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
  useSearchParams: () => new URLSearchParams(),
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
it("keeps credentials in settings beside who you are", async () => {
  render(<SettingsPage />);
  expect(await screen.findByText("owner@test.local")).toBeVisible();
  expect(
    screen.queryByRole("button", { name: "Profile", exact: true }),
  ).not.toBeInTheDocument();
  expect(screen.queryByText("Vouch policy")).not.toBeInTheDocument();
  await userEvent.click(
    screen.getByRole("button", { name: "Delete account", exact: true }),
  );
  expect(window.location.hash).toBe("#danger");
});
it.each(["profile", "privacy"])(
  "opens Account for old #%s links",
  async (hash) => {
    window.history.replaceState(null, "", `/app/settings#${hash}`);
    render(<SettingsPage />);
    expect(await screen.findByText("owner@test.local")).toBeVisible();
    expect(state.replace).not.toHaveBeenCalled();
    expect(window.location.hash).toBe("#account");
  },
);
it("reads back your name and one line, and sends you to your page to edit them", async () => {
  render(<SettingsPage />);
  expect(await screen.findByText("Owner")).toBeVisible();
  expect(screen.getByText("Makes maps")).toBeVisible();
  expect(
    screen.getByRole("link", { name: "Edit on your page" }),
  ).toHaveAttribute("href", "/b/owner");
  expect(screen.queryByRole("textbox", { name: "Name" })).toBeNull();
  expect(screen.getByRole("textbox", { name: "Handle" })).toHaveValue("owner");
  expect(screen.getByRole("button", { name: "Save" })).toBeDisabled();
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
it("shows no Vouches tab to someone with nothing to manage", async () => {
  render(<SettingsPage />);
  await screen.findByText("owner@test.local");
  expect(
    screen.queryByRole("button", { name: "Vouches" }),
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
  await userEvent.click(await screen.findByRole("button", { name: "Vouches" }));
  expect(window.location.hash).toBe("#vouches");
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
