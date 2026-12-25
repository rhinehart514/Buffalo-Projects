import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import {
  AppRouterContext,
  type AppRouterInstance,
} from "next/dist/shared/lib/app-router-context.shared-runtime";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { OrderScreen } from "./OrderScreen";
import { YourOrderScreen } from "./YourOrderScreen";

import type { OpenPageAnswer, YourOrder } from "@/projectRecord/orderContract";

const open: NonNullable<OpenPageAnswer["open"]> = {
  projectName: "Corner Bakes",
  page: {
    title: "Saturday bread",
    about: "",
    items: [
      {
        id: "loaf",
        name: "Sourdough loaf",
        priceCents: 900,
        note: "",
        soldOut: false,
      },
      { id: "pie", name: "Pie", priceCents: 2_000, note: "", soldOut: true },
    ],
    howToGet: "Pick up Saturday morning",
    lastDay: null,
    payNote: "Pay online",
    payUrl: "https://pay.example.com/corner",
  },
};

const yours: YourOrder = {
  projectName: "Corner Bakes",
  title: "Saturday bread",
  items: [{ id: "loaf", name: "Sourdough loaf", priceCents: 900, quantity: 2 }],
  totalCents: 1_800,
  name: "Bo",
  contact: "bo@example.com",
  note: "",
  state: "new",
  createdAt: "2026-12-20T15:00:00.000Z",
  updatedAt: "2026-12-20T15:00:00.000Z",
  howToGet: "Pick up Saturday morning",
  payNote: "",
  payUrl: null,
};

const push = vi.fn();
const router: AppRouterInstance = {
  back: vi.fn(),
  forward: vi.fn(),
  prefetch: vi.fn(),
  push,
  refresh: vi.fn(),
  replace: vi.fn(),
};
const sent = vi.fn();
let answers: Array<() => Response>;

beforeEach(() => {
  push.mockClear();
  sent.mockClear();
  answers = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (_path: string, init: RequestInit = {}) => {
      if (init.method) {
        sent(init.method, init.body ? JSON.parse(String(init.body)) : null);
      }
      return answers.shift()?.() ?? new Response(null, { status: 500 });
    }),
  );
});
afterEach(() => {
  vi.unstubAllGlobals();
});

const showPage = () =>
  render(
    <AppRouterContext.Provider value={router}>
      <OrderScreen token="t" />
    </AppRouterContext.Provider>,
  );

it("sends what was picked and typed, and retries as the same order", async () => {
  answers = [
    () => Response.json({ open }),
    () => new Response(null, { status: 500 }),
    () => Response.json({ ok: true }),
  ];
  showPage();
  const more = await screen.findByRole("button", {
    name: "One more Sourdough loaf",
  });
  expect(screen.queryByRole("button", { name: "One more Pie" })).toBeNull();
  expect(
    screen.getByRole("link", { name: /pay\.example\.com/u }),
  ).toHaveAttribute("href", "https://pay.example.com/corner");
  const send = screen.getByRole("button", { name: "Send order" });
  expect(send).toBeDisabled();
  fireEvent.click(more);
  fireEvent.click(more);
  expect(screen.getAllByText("$18.00").length).toBeGreaterThan(0);

  fireEvent.change(screen.getByLabelText("Your name"), {
    target: { value: "Bo" },
  });
  fireEvent.click(send);
  expect(screen.getByRole("alert")).toBeInTheDocument();
  expect(sent).not.toHaveBeenCalled();

  fireEvent.change(screen.getByLabelText("Email or phone, one is enough"), {
    target: { value: "bo@example.com" },
  });
  fireEvent.click(send);
  await waitFor(() => expect(send).toBeEnabled());
  expect(push).not.toHaveBeenCalled();
  fireEvent.click(send);
  await waitFor(() => expect(push).toHaveBeenCalled());

  const [first, second] = sent.mock.calls.map(([, body]) => body);
  expect(first).toMatchObject({
    items: [{ id: "loaf", quantity: 2, priceCents: 900 }],
    name: "Bo",
    contact: "bo@example.com",
  });
  expect(second).toEqual(first);
  expect(push).toHaveBeenCalledWith(`/order/yours/${first.key}`);
});

it("says a closed page isn't taking orders", async () => {
  answers = [() => Response.json({ open: null })];
  showPage();
  expect(
    await screen.findByRole("heading", { name: "Not taking orders right now" }),
  ).toBeInTheDocument();
  expect(screen.queryByRole("textbox")).toBeNull();
});

it("cancels and deletes a buyer's own order only after asking", async () => {
  answers = [
    () => Response.json({ order: yours }),
    () => Response.json({ order: { ...yours, state: "cancelled" } }),
    () => Response.json({ ok: true }),
  ];
  render(<YourOrderScreen token="k" />);
  fireEvent.click(await screen.findByRole("button", { name: "Cancel order" }));
  expect(sent).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Cancel order" }));
  expect(
    await screen.findByRole("heading", { name: "Order cancelled" }),
  ).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Delete order" }));
  fireEvent.click(screen.getByRole("button", { name: "Delete order" }));
  expect(
    await screen.findByRole("heading", { name: "Order deleted" }),
  ).toBeInTheDocument();
  expect(sent.mock.calls).toEqual([
    ["POST", { state: "cancelled" }],
    ["DELETE", null],
  ]);
});
