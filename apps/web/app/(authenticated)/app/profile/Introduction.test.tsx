import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it, vi } from "vitest";

import { Introduction } from "./Introduction";

const builder = {
  uid: "owner",
  name: "Mara",
  handle: "mara",
  oneLiner: "Making a workshop.",
  privacy: "private",
  tags: ["design"],
};
vi.mock("@/stores/authStore", () => ({
  useAuthStore: (select: (s: { user: { uid: string } }) => unknown) =>
    select({ user: { uid: "owner" } }),
}));
vi.mock("@/lib/http/getIdToken", () => ({ getIdToken: async () => "token" }));
vi.mock("./AvatarUpload", () => ({
  AvatarUpload: () => <span>Photo upload</span>,
}));
beforeEach(() =>
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => Response.json({ builder })),
  ),
);
it("retains a failed introduction draft and submits handle changes separately", async () => {
  const user = userEvent.setup();
  render(<Introduction />);
  const name = await screen.findByLabelText("Name");
  await user.clear(name);
  await user.type(name, "Mara Ellis");
  await user.click(screen.getByText("Skills & profile address"));
  const address = screen.getByLabelText("Profile address");
  await user.clear(address);
  await user.type(address, "mara-ellis");
  vi.mocked(fetch).mockResolvedValueOnce(
    Response.json({ error: "Address taken" }, { status: 409 }),
  );
  await user.click(screen.getByRole("button", { name: "Save introduction" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Address taken");
  expect(name).toHaveValue("Mara Ellis");
  vi.mocked(fetch)
    .mockResolvedValueOnce(
      Response.json({ builder: { ...builder, handle: "mara-ellis" } }),
    )
    .mockResolvedValueOnce(
      Response.json({
        builder: { ...builder, handle: "mara-ellis", name: "Mara Ellis" },
      }),
    );
  await user.click(screen.getByRole("button", { name: "Save introduction" }));
  await waitFor(() =>
    expect(screen.getByText("Introduction saved.")).toBeVisible(),
  );
  const writes = vi
    .mocked(fetch)
    .mock.calls.filter(([, init]) => init?.method === "PUT");
  expect(JSON.parse(writes[1]?.[1]?.body as string)).toEqual({
    handle: "mara-ellis",
  });
  expect(JSON.parse(writes[2]?.[1]?.body as string)).not.toHaveProperty(
    "handle",
  );
});
it("requires an explicit sharing save and preserves private visibility on failure", async () => {
  const user = userEvent.setup();
  render(<Introduction />);
  const select = await screen.findByLabelText("Profile visibility");
  await user.selectOptions(select, "public");
  expect(
    vi.mocked(fetch).mock.calls.filter(([, init]) => init?.method === "POST"),
  ).toHaveLength(0);
  vi.mocked(fetch).mockResolvedValueOnce(
    Response.json({ error: "Try again" }, { status: 500 }),
  );
  await user.click(screen.getByRole("button", { name: "Save sharing choice" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Try again");
  expect(
    screen.queryByRole("link", { name: "View saved profile" }),
  ).not.toBeInTheDocument();
});

it("reports unsaved modal edits, including a sharing choice, without saving them", async () => {
  const dirty = vi.fn();
  render(<Introduction onDirtyChange={dirty} />);
  const name = await screen.findByLabelText("Name");
  expect(
    screen.queryByRole("link", { name: "Your collection" }),
  ).not.toBeInTheDocument();
  await userEvent.clear(name);
  await userEvent.type(name, "Mara Updated");
  await waitFor(() => expect(dirty).toHaveBeenLastCalledWith(true));
  await userEvent.click(
    screen.getByRole("button", { name: "Discard changes" }),
  );
  await waitFor(() => expect(dirty).toHaveBeenLastCalledWith(false));
  await userEvent.click(
    screen.getByText("Profile visibility", { selector: "summary" }),
  );
  await userEvent.selectOptions(
    screen.getByLabelText("Profile visibility"),
    "public",
  );
  await waitFor(() => expect(dirty).toHaveBeenLastCalledWith(true));
  expect(
    vi
      .mocked(fetch)
      .mock.calls.filter(
        ([, init]) => init?.method === "PUT" || init?.method === "POST",
      ),
  ).toHaveLength(0);
});

it("saves About, links, and directory listing with the introduction, never with a handle", async () => {
  const user = userEvent.setup();
  render(<Introduction />);
  await user.type(await screen.findByLabelText("About"), "I build kiosks.");
  await user.type(screen.getByLabelText("Website"), "mara.dev");
  await user.click(screen.getByText("Appearance and discovery"));
  await user.click(
    screen.getByRole("checkbox", {
      name: "List my public profile in the builder directory",
    }),
  );
  vi.mocked(fetch).mockResolvedValueOnce(
    Response.json({
      builder: {
        ...builder,
        bio: "I build kiosks.",
        socialLinks: { website: "https://mara.dev" },
        showInDirectory: false,
      },
    }),
  );
  await user.click(screen.getByRole("button", { name: "Save introduction" }));
  await waitFor(() =>
    expect(screen.getByText("Introduction saved.")).toBeVisible(),
  );
  const writes = vi
    .mocked(fetch)
    .mock.calls.filter(([, init]) => init?.method === "PUT")
    .map(([, init]) => JSON.parse(String(init?.body)));
  expect(writes).toHaveLength(1);
  expect(writes[0]).toMatchObject({
    bio: "I build kiosks.",
    socialLinks: {
      website: "https://mara.dev",
      github: "",
      linkedin: "",
      twitter: "",
    },
    showInDirectory: false,
  });
  expect(writes[0]).not.toHaveProperty("handle");
});

it("blocks a save with an unsafe link before writing anything", async () => {
  const user = userEvent.setup();
  render(<Introduction />);
  await user.type(
    await screen.findByLabelText("GitHub"),
    "javascript:alert(1)",
  );
  await user.click(screen.getByRole("button", { name: "Save introduction" }));
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "GitHub needs to be a web address",
  );
  expect(
    vi.mocked(fetch).mock.calls.filter(([, init]) => init?.method === "PUT"),
  ).toHaveLength(0);
});
