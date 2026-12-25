import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { ProjectPhotos } from "./ProjectPhotos";

import type { User } from "@/domain/authUser";
import type { ProjectPhoto } from "@/projectRecord/photo";
import { useAuthStore } from "@/stores/authStore";
import { forgetOwnerReads } from "@/stores/ownerReads";
import { todayIso } from "@/time/buffaloDate";

const photo = (id: string, over: Partial<ProjectPhoto> = {}): ProjectPhoto => ({
  id,
  day: "2026-12-12",
  words: null,
  addedBy: "u1",
  addedAt: "2026-12-13T00:00:00.000Z",
  ...over,
});

const signedIn = useAuthStore.getState();
let held: ProjectPhoto[];
let refuse: string | null;
const sent = vi.fn();

beforeEach(() => {
  refuse = null;
  sent.mockClear();
  forgetOwnerReads();
  useAuthStore.setState({
    // SAFETY: the photos read only the uid.
    user: { uid: "u1" } as User,
    initialized: true,
  });
  let made = 0;
  vi.stubGlobal(
    "URL",
    class extends URL {
      static override createObjectURL = () => `blob:fixture-${(made += 1)}`;
      static override revokeObjectURL = vi.fn();
    },
  );
  vi.stubGlobal(
    "fetch",
    vi.fn(async (path: string, init: RequestInit = {}) => {
      const method = init.method ?? "GET";
      const id = /photos\/(.+)$/u.exec(path)?.[1];
      if (method !== "GET") {
        sent(method, path, init);
        if (refuse) {
          return Response.json({ error: refuse }, { status: 400 });
        }
        if (method === "DELETE") {
          held = held.filter((each) => each.id !== id);
          return Response.json({ ok: true });
        }
        const added = photo("new", { words: "Sign is up" });
        held = [added, ...held];
        return Response.json({ photo: added });
      }
      return id
        ? new Response("picture")
        : Response.json({
            photos: held,
            people: { u2: { name: "Bo", initials: "B", photo: null } },
          });
    }),
  );
});
afterEach(() => {
  // A chosen photo is let go as its sheet unmounts, so before the stubs go.
  cleanup();
  useAuthStore.setState(signedIn);
  vi.unstubAllGlobals();
});

const show = (photos: ProjectPhoto[], canAdd = true, owner = false) => {
  held = photos;
  return render(<ProjectPhotos projectId="p1" canAdd={canAdd} owner={owner} />);
};
const choose = (bytes: number) => {
  const file = new File(["x"], "stall.jpg", { type: "image/jpeg" });
  Object.defineProperty(file, "size", { value: bytes });
  fireEvent.change(screen.getByLabelText("Photo"), {
    target: { files: [file] },
  });
};

it("shows each photo with its day, its words and who added it", async () => {
  const { container } = show([
    photo("a", { words: "First batch" }),
    photo("b", { day: "2026-12-01", addedBy: "u2" }),
  ]);
  expect(await screen.findByText("First batch")).toBeInTheDocument();
  const [mine, theirs] = screen.getAllByRole("listitem");
  expect(mine).toHaveTextContent("Dec 12, 2026 · Added by you");
  expect(theirs).toHaveTextContent("Dec 1, 2026 · Added by Bo");
  await waitFor(() =>
    expect(container.querySelectorAll('img[src^="blob:"]')).toHaveLength(2),
  );
});

it("adds one with today's day, and says who sees it first", async () => {
  show([]);
  fireEvent.click(await screen.findByRole("button", { name: "Add a photo" }));
  expect(
    await screen.findByText("Only people on this project see it."),
  ).toBeInTheDocument();
  expect(screen.getByLabelText("Day")).toHaveValue(todayIso());
  expect(screen.getByRole("button", { name: "Add" })).toBeDisabled();
  choose(1_000);
  fireEvent.change(screen.getByLabelText("What it shows (optional)"), {
    target: { value: "Sign is up" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Add" }));
  expect(await screen.findByText("Sign is up")).toBeInTheDocument();
  const [method, path, init] = sent.mock.calls[0] ?? [];
  expect([method, path]).toEqual(["POST", "/api/projects/p1/photos"]);
  expect(init.body.get("day")).toBe(todayIso());
  expect(init.body.get("words")).toBe("Sign is up");
  // The browser writes the form's type itself, with its boundary.
  expect(new Headers(init.headers).has("Content-Type")).toBe(false);
});

it("says why one can't be added, and keeps what was typed", async () => {
  show([]);
  fireEvent.click(await screen.findByRole("button", { name: "Add a photo" }));
  await screen.findByLabelText("Photo");
  choose(9_000_001);
  expect(screen.getByRole("alert")).toHaveTextContent("over 9 MB");
  choose(1_000);
  fireEvent.change(screen.getByLabelText("Day"), {
    target: { value: "2999-01-01" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Add" }));
  expect(screen.getByRole("alert")).toHaveTextContent("can’t be after today");
  expect(sent).not.toHaveBeenCalled();
  fireEvent.change(screen.getByLabelText("Day"), {
    target: { value: "2026-12-01" },
  });
  refuse = "Use a JPEG, PNG or WebP picture";
  fireEvent.click(screen.getByRole("button", { name: "Add" }));
  await waitFor(() =>
    expect(screen.getByRole("alert")).toHaveTextContent("Use a JPEG"),
  );
  expect(screen.getByLabelText("Day")).toHaveValue("2026-12-01");
});

it("deletes yours after asking, and offers no delete on someone else's", async () => {
  show([
    photo("a", { words: "First batch" }),
    photo("b", { words: "Theirs", addedBy: "u2" }),
  ]);
  fireEvent.click(await screen.findByRole("button", { name: "Open Theirs" }));
  await screen.findByRole("dialog");
  expect(screen.queryByRole("button", { name: "Delete" })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: "Close" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());

  fireEvent.click(screen.getByRole("button", { name: "Open First batch" }));
  fireEvent.click(await screen.findByRole("button", { name: "Delete" }));
  expect(sent).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Delete this photo" }));
  await waitFor(() =>
    expect(screen.queryByText("First batch")).not.toBeInTheDocument(),
  );
  expect(sent.mock.calls[0]?.slice(0, 2)).toEqual([
    "DELETE",
    "/api/projects/p1/photos/a",
  ]);
});

it("lets an owner delete anyone's, and gives a viewer nothing to change", async () => {
  const theirs = [photo("b", { words: "Theirs", addedBy: "u2" })];
  const { unmount } = show(theirs, true, true);
  fireEvent.click(await screen.findByRole("button", { name: "Open Theirs" }));
  expect(
    await screen.findByRole("button", { name: "Delete" }),
  ).toBeInTheDocument();
  unmount();
  show(theirs, false);
  expect(await screen.findByText("Theirs")).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Add a photo" })).toBeNull();
});

it("shows a viewer no empty section", async () => {
  const { container } = show([], false);
  await waitFor(() => expect(fetch).toHaveBeenCalled());
  expect(container).toBeEmptyDOMElement();
});

it("shows the newest few, then more", async () => {
  show(Array.from({ length: 8 }, (_, n) => photo(`p${n}`)));
  expect(await screen.findAllByRole("listitem")).toHaveLength(6);
  fireEvent.click(screen.getByRole("button", { name: "2 more" }));
  expect(screen.getAllByRole("listitem")).toHaveLength(8);
});
