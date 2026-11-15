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
it("shows who you are above the sign-in details", async () => {
  render(<SettingsPage />);
  expect(await screen.findByRole("textbox", { name: "Name" })).toHaveValue(
    "Owner",
  );
  expect(screen.getByRole("textbox", { name: "Handle" })).toHaveValue("owner");
  expect(screen.getByRole("textbox", { name: "In one line" })).toHaveValue(
    "Makes maps",
  );
  expect(screen.getByRole("button", { name: "Save" })).toBeDisabled();
});
it("saves a new name and handle as two writes, handle first", async () => {
  const user = userEvent.setup();
  render(<SettingsPage />);
  const name = await screen.findByRole("textbox", { name: "Name" });
  await user.clear(name);
  await user.type(name, "Ada");
  const handle = screen.getByRole("textbox", { name: "Handle" });
  await user.clear(handle);
  await user.type(handle, "ada");
  await user.click(screen.getByRole("button", { name: "Save" }));
  const bodies = vi
    .mocked(fetch)
    .mock.calls.filter(([, init]) => init?.method === "PUT")
    .map(([, init]) => JSON.parse(String(init?.body)));
  expect(bodies[0]).toEqual({ handle: "ada" });
  expect(bodies[1]).toMatchObject({ name: "Ada", oneLiner: "Makes maps" });
});
it("keeps vouches reachable from Settings", async () => {
  render(<SettingsPage />);
  await screen.findByText("owner@test.local");
  await userEvent.click(screen.getByRole("button", { name: "Vouches" }));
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
