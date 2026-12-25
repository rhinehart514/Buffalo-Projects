import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import type { OrderPageContent } from "@buffalo/schema";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { ProjectOrders } from "./ProjectOrders";

import type { User } from "@/domain/authUser";
import type { OrderPageAnswer, OrderRead } from "@/projectRecord/orderContract";
import { useAuthStore } from "@/stores/authStore";
import { forgetOwnerReads } from "@/stores/ownerReads";

const URL_OF_PAGE = "https://buffaloprojects.com/order/fixture-link";

const content: OrderPageContent = {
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
  ],
  howToGet: "Pick up Saturday morning",
  lastDay: null,
  payNote: "",
  payUrl: null,
};

const order = (id: string, over: Partial<OrderRead> = {}): OrderRead => ({
  id,
  title: "Saturday bread",
  items: [{ id: "loaf", name: "Sourdough loaf", priceCents: 900, quantity: 2 }],
  totalCents: 1_800,
  state: "new",
  createdAt: "2026-12-20T15:00:00.000Z",
  updatedAt: "2026-12-20T15:00:00.000Z",
  buyer: { name: "Bo", contact: "bo@example.com", note: "Sliced, please" },
  ...over,
});

const nothingYet: OrderPageAnswer = {
  page: null,
  canEdit: true,
  canOpen: true,
  orders: [],
};
const open: OrderPageAnswer = {
  ...nothingYet,
  page: { draft: content, live: content, changed: false, url: URL_OF_PAGE },
};

const signedIn = useAuthStore.getState();
let held: OrderPageAnswer | null;
const sent = vi.fn();

beforeEach(() => {
  sent.mockClear();
  forgetOwnerReads();
  useAuthStore.setState({
    // SAFETY: orders read only the uid.
    user: { uid: "u1" } as User,
    initialized: true,
  });
  vi.stubGlobal(
    "fetch",
    vi.fn(async (path: string, init: RequestInit = {}) => {
      if (!held) {
        return Response.json({ error: "Not found" }, { status: 404 });
      }
      const method = init.method ?? "GET";
      if (method === "GET") {
        return Response.json(held);
      }
      const body = init.body ? JSON.parse(String(init.body)) : null;
      sent(method, path, body);
      const id = /orders\/(.+)$/u.exec(path)?.[1];
      if (id && method === "PATCH") {
        return Response.json({ order: order(id, { state: body.state }) });
      }
      if (method === "DELETE") {
        return Response.json({ ok: true });
      }
      const { page, canEdit, canOpen } = open;
      return Response.json({ page, canEdit, canOpen });
    }),
  );
});
afterEach(() => {
  useAuthStore.setState(signedIn);
  vi.unstubAllGlobals();
});

const show = (answer: OrderPageAnswer | null) => {
  held = answer;
  return render(<ProjectOrders projectId="p1" />);
};
const type = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

it("shows nothing while order pages are off", async () => {
  const { container } = show(null);
  await waitFor(() => expect(fetch).toHaveBeenCalled());
  await waitFor(() => expect(container).toBeEmptyDOMElement());
});

it("shows someone who can't make a page nothing until there is one", async () => {
  const { container } = show({ ...nothingYet, canEdit: false, canOpen: false });
  await waitFor(() => expect(fetch).toHaveBeenCalled());
  expect(container).toBeEmptyDOMElement();
});

it("opens the page that is on screen, then hands over its link", async () => {
  show(nothingYet);
  fireEvent.click(
    await screen.findByRole("button", { name: "Make an order page" }),
  );
  await screen.findByRole("dialog");
  type("Title", "Saturday bread");
  type("Item 1", "Sourdough loaf");
  fireEvent.click(screen.getByRole("button", { name: "Open it" }));
  expect(screen.getByRole("alert")).toHaveTextContent(
    "Give every item a price",
  );
  expect(sent).not.toHaveBeenCalled();

  type("Price of item 1, in dollars", "$9.00");
  type("How people get it", "Pick up Saturday morning");
  fireEvent.click(screen.getByRole("button", { name: "Open it" }));
  expect(await screen.findByLabelText("Order page link")).toHaveValue(
    URL_OF_PAGE,
  );
  expect(sent.mock.calls).toEqual([
    [
      "POST",
      "/api/projects/p1/order-page",
      {
        move: "open",
        page: {
          title: "Saturday bread",
          about: "",
          items: [
            { name: "Sourdough loaf", price: 9, note: "", soldOut: false },
          ],
          howToGet: "Pick up Saturday morning",
          lastDay: null,
          payNote: "",
          payUrl: null,
        },
      },
    ],
  ]);
});

it("refuses a payment link that isn't https, and links the state's food rules", async () => {
  show({ ...open, page: { ...open.page!, live: null, url: null } });
  fireEvent.click(await screen.findByRole("button", { name: "Order page" }));
  await screen.findByRole("dialog");
  expect(
    screen.getByRole("link", { name: /home processor page/u }),
  ).toHaveAttribute(
    "href",
    "https://agriculture.ny.gov/food-safety/home-processing",
  );
  type("Your payment link (optional)", "http://pay.example.com");
  fireEvent.click(screen.getByRole("button", { name: "Save draft" }));
  expect(screen.getByRole("alert")).toHaveTextContent("https");
  expect(sent).not.toHaveBeenCalled();
});

it("shows who ordered, what and the total, and marks it", async () => {
  show({ ...open, orders: [order("o1")] });
  const row = within(await screen.findByRole("listitem"));
  expect(row.getByText("2 × Sourdough loaf")).toBeInTheDocument();
  expect(row.getByText("$18.00")).toBeInTheDocument();
  expect(row.getByText("“Sliced, please”")).toBeInTheDocument();
  expect(row.getByRole("link", { name: "bo@example.com" })).toHaveAttribute(
    "href",
    "mailto:bo@example.com",
  );
  fireEvent.change(row.getByLabelText("Where Bo’s order is"), {
    target: { value: "ready" },
  });
  await waitFor(() =>
    expect(row.getByLabelText("Where Bo’s order is")).toHaveValue("ready"),
  );
  expect(sent.mock.calls).toEqual([
    ["PATCH", "/api/projects/p1/orders/o1", { state: "ready" }],
  ]);
});

it("deletes an order only after asking", async () => {
  show({ ...open, orders: [order("o1")] });
  fireEvent.click(await screen.findByRole("button", { name: "Delete" }));
  expect(sent).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole("button", { name: "Delete this order" }));
  await waitFor(() => expect(screen.queryByRole("listitem")).toBeNull());
  expect(sent.mock.calls[0]?.slice(0, 2)).toEqual([
    "DELETE",
    "/api/projects/p1/orders/o1",
  ]);
});

it("gives a viewer no buyer, no link and nothing to change", async () => {
  show({
    page: { ...open.page!, url: null },
    canEdit: false,
    canOpen: false,
    orders: [order("o1", { buyer: null })],
  });
  const row = within(await screen.findByRole("listitem"));
  expect(row.getByText("An order")).toBeInTheDocument();
  expect(screen.queryByRole("combobox")).toBeNull();
  expect(screen.queryByRole("button")).toBeNull();
});
