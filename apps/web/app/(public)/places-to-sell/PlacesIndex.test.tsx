import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { NuqsTestingAdapter, type UrlUpdateEvent } from "nuqs/adapters/testing";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";

import { PlacesIndex, type PlacesIndexItem } from "./PlacesIndex";

const item = (
  id: string,
  over: Partial<PlacesIndexItem> = {},
): PlacesIndexItem => ({
  id,
  href: `/places-to-sell/${id}`,
  name: id,
  kind: "market",
  towns: ["Buffalo"],
  makes: ["crafts"],
  status: "doesnt-say",
  date: null,
  cost: null,
  fields: [id],
  ...over,
});

const items = [
  item("Maple Market", {
    status: "taking",
    date: "by Jan 31",
    cost: "$35 a day.",
    fields: ["Maple Market", "jewelry and candles"],
  }),
  item("Birch Kitchen", {
    kind: "kitchen",
    towns: ["Lockport"],
    makes: ["food"],
  }),
  item("Cedar Shop", { kind: "shop", makes: [] }),
];

function renderAt(searchParams: string) {
  const onUrlUpdate = vi.fn<(event: UrlUpdateEvent) => void>();
  render(<PlacesIndex items={items} towns={["Buffalo", "Lockport"]} />, {
    wrapper: ({ children }: { children: ReactNode }) => (
      <NuqsTestingAdapter searchParams={searchParams} onUrlUpdate={onUrlUpdate}>
        {children}
      </NuqsTestingAdapter>
    ),
  });
  return onUrlUpdate;
}

const names = () =>
  within(screen.getByRole("table", { name: "Places to sell" }))
    .queryAllByRole("link")
    .map((link) => link.textContent);

describe("the places to sell list", () => {
  it("shows whether each takes makers, and says ask them when its page doesn't", () => {
    renderAt("");
    expect(names()).toEqual(["Maple Market", "Birch Kitchen", "Cedar Shop"]);
    const table = screen.getByRole("table", { name: "Places to sell" });
    expect(within(table).getAllByText("Taking makers")).toHaveLength(1);
    expect(within(table).getByText(/by Jan 31/u)).toBeInTheDocument();
    expect(within(table).getByText("$35 a day.")).toBeInTheDocument();
    expect(within(table).getAllByText("Ask them")).toHaveLength(2);
    // On a card it would read as the price, so the record says it instead.
    expect(within(table).queryByText("Not stated")).toBeNull();
  });

  it("says the day a place opens once", () => {
    render(
      <NuqsTestingAdapter>
        <PlacesIndex
          items={[item("Elm Fair", { status: "later", date: "opens Aug 1" })]}
          towns={[]}
        />
      </NuqsTestingAdapter>,
    );
    const table = screen.getByRole("table", { name: "Places to sell" });
    expect(within(table).getByText("Opens Aug 1")).toBeInTheDocument();
    expect(within(table).queryByText("Opens later")).toBeNull();
  });

  it("opens narrowed from its address", () => {
    renderAt("?kind=kitchen&town=Lockport");
    expect(names()).toEqual(["Birch Kitchen"]);
  });

  it("finds what you make in a place's own words", () => {
    renderAt("?q=candles");
    expect(names()).toEqual(["Maple Market"]);
  });

  it("says how many more don't say what they take", async () => {
    const onUrlUpdate = renderAt("?makes=food");
    expect(names()).toEqual(["Birch Kitchen"]);
    expect(
      screen.getByText(/1 more place doesn’t say what it takes/u),
    ).toBeInTheDocument();
    fireEvent.click(
      screen.getByRole("button", { name: "Show all kinds of makers" }),
    );
    await waitFor(() => expect(onUrlUpdate).toHaveBeenCalled());
    expect(onUrlUpdate.mock.lastCall?.[0].queryString).toBe("");
  });

  it("puts a choice in the address", async () => {
    const onUrlUpdate = renderAt("");
    fireEvent.change(screen.getByLabelText("What you make"), {
      target: { value: "food" },
    });
    await waitFor(() =>
      expect(onUrlUpdate.mock.lastCall?.[0].queryString).toBe("?makes=food"),
    );
  });

  it("offers everything again when nothing matches", async () => {
    const onUrlUpdate = renderAt("?q=zeppelin&town=Buffalo");
    expect(screen.queryByRole("table")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Show everything" }));
    await waitFor(() =>
      expect(onUrlUpdate.mock.lastCall?.[0].queryString).toBe(""),
    );
  });
});
