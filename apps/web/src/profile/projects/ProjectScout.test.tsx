import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { ProjectScout } from "./ProjectScout";

import type { User } from "@/domain/authUser";
import type { ScoutView } from "@/scout/contracts";
import { useAuthStore } from "@/stores/authStore";
import { forgetOwnerReads } from "@/stores/ownerReads";

const KEY = "buyer:abc";
const blank: ScoutView = {
  look: null,
  openings: [],
  more: 0,
  answers: [],
  others: {},
  listening: 0,
  canChange: true,
};
const looking: ScoutView = {
  ...blank,
  look: {
    making: "Murals for shops",
    kinds: ["buyer"],
    goods: null,
    eventWords: [],
    buyerWords: ["mural"],
  },
  openings: [
    {
      key: KEY,
      kind: "buyer",
      title: "Lobby mural",
      organization: "Test Water Authority",
      url: null,
      sourceUrl: "https://example.org/report",
      facts: ["A past purchase, not an open request"],
      closesOn: null,
      checkedAt: "2026-12-25",
    },
  ],
};
const answer = {
  key: KEY,
  kind: "buyer",
  title: "Lobby mural",
  organization: "Test Water Authority",
  askedOn: "2026-12-01",
  said: "yes",
  answeredOn: "2026-12-11",
  share: false,
  mine: true,
} as const;

const signedIn = useAuthStore.getState();
const sent = vi.fn();
let held: ScoutView | null;

beforeEach(() => {
  sent.mockClear();
  forgetOwnerReads();
  useAuthStore.setState({
    // SAFETY: only the uid is read.
    user: { uid: "u1" } as User,
    initialized: true,
  });
  vi.stubGlobal(
    "fetch",
    vi.fn(async (_path: string, init: RequestInit = {}) => {
      if (!held) {
        return Response.json({ error: "Not found" }, { status: 404 });
      }
      if (init.method && init.method !== "GET") {
        sent(init.method, init.body ? JSON.parse(String(init.body)) : null);
        held = looking;
      }
      return Response.json(held);
    }),
  );
});
afterEach(() => {
  useAuthStore.setState(signedIn);
  vi.unstubAllGlobals();
});

const show = (view: ScoutView | null) => {
  held = view;
  return render(<ProjectScout projectId="p1" name="Shop murals" />);
};

it("shows nothing while it is off, nor to someone who can't use an empty one", async () => {
  for (const view of [null, { ...blank, canChange: false }]) {
    forgetOwnerReads();
    const { container, unmount } = show(view);
    await waitFor(() => expect(fetch).toHaveBeenCalled());
    await waitFor(() => expect(container).toBeEmptyDOMElement());
    unmount();
  }
});

it("asks once what to look for, and says what is missing", async () => {
  show(blank);
  fireEvent.click(
    await screen.findByRole("button", { name: "Say what you make" }),
  );
  const save = await screen.findByRole("button", { name: "Save" });
  fireEvent.click(save);
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "Say what you’re making.",
  );
  fireEvent.change(screen.getByLabelText("What are you making?"), {
    target: { value: "Murals for shops" },
  });
  fireEvent.click(screen.getByRole("checkbox", { name: "Events" }));
  fireEvent.click(save);
  expect(screen.getByRole("alert")).toHaveTextContent(
    "Say what kind of events, such as craft fair.",
  );
  fireEvent.change(screen.getByLabelText("What kind of events?"), {
    target: { value: "craft fair,  Gallery opening, craft fair," },
  });
  fireEvent.click(save);
  await waitFor(() =>
    expect(sent).toHaveBeenCalledWith("PUT", {
      making: "Murals for shops",
      product: null,
      by: null,
      kinds: ["class", "money", "event"],
      goods: null,
      eventWords: ["craft fair", "Gallery opening"],
      buyerWords: [],
    }),
  );
  expect(
    await screen.findByText("Looking for: Murals for shops"),
  ).toBeVisible();
});

it("keeps who was asked, sharing only when they tick it", async () => {
  show(looking);
  fireEvent.click(await screen.findByRole("button", { name: "I asked them" }));
  fireEvent.change(await screen.findByLabelText("Day you asked"), {
    target: { value: "2026-12-01" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Save" }));
  await waitFor(() =>
    expect(sent).toHaveBeenCalledWith("POST", {
      key: KEY,
      askedOn: "2026-12-01",
      said: null,
      answeredOn: null,
      note: null,
      share: false,
    }),
  );
});

it("shows what came back, how others waited, and who is told", async () => {
  show({
    ...looking,
    answers: [
      answer,
      {
        ...answer,
        key: "money:gone",
        title: "Old grant",
        said: null,
        answeredOn: null,
      },
    ],
    others: { [KEY]: { people: 6, yes: 2, middleDays: 9 } },
    listening: 1,
  });
  expect(await screen.findByText("Yes, in 10 days")).toBeVisible();
  expect(screen.getByText("Asked before")).toBeVisible();
  expect(screen.getByText("Old grant")).toBeVisible();
  expect(
    screen.getByText(
      "6 people here asked too. 2 got a yes, and half heard back within 9 days.",
    ),
  ).toBeVisible();
  expect(
    screen.getByText("One of your agents is told when something new fits."),
  ).toBeVisible();
  expect(screen.queryByText("Have ChatGPT tell you")).toBeNull();
});
