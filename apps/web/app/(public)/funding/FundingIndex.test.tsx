import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { NuqsTestingAdapter, type UrlUpdateEvent } from "nuqs/adapters/testing";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  addressFromAnswers,
  answersFromAddress,
  FundingIndex,
  type FundingIndexItem,
} from "./FundingIndex";

const item = (
  id: string,
  over: Partial<FundingIndexItem> = {},
): FundingIndexItem => ({
  id,
  href: `/funding/${id}`,
  name: `Program ${id}`,
  organizer: "Fixture Agency",
  place: null,
  kind: "Loan",
  group: "money",
  award: null,
  who: null,
  when: "Rolling",
  whenSort: "1",
  dueSoon: false,
  noEquity: false,
  searchText: `program ${id}`,
  rules: [],
  gives: null,
  awardCatch: null,
  ...over,
});

const items = [
  item("chq", {
    name: "County Loan",
    searchText: "county loan",
    rules: [
      {
        kind: "place",
        places: ["chautauqua"],
        line: "Only for Chautauqua County.",
        quote: "businesses located in Chautauqua County",
      },
    ],
  }),
  item("noted", {
    name: "Noted Loan",
    searchText: "noted loan",
    rules: [
      {
        kind: "note",
        line: "Not for retail.",
        quote: "may not be used for retail facilities",
      },
    ],
  }),
  item("pitch", {
    name: "Pitch Night",
    group: "competitions",
    searchText: "pitch night",
  }),
];

function renderAt(
  searchParams: string,
  shown: readonly FundingIndexItem[] = items,
) {
  const onUrlUpdate = vi.fn<(event: UrlUpdateEvent) => void>();
  render(<FundingIndex items={shown} />, {
    wrapper: ({ children }: { children: ReactNode }) => (
      <NuqsTestingAdapter searchParams={searchParams} onUrlUpdate={onUrlUpdate}>
        {children}
      </NuqsTestingAdapter>
    ),
  });
  return onUrlUpdate;
}

const programs = () =>
  within(screen.getByRole("table", { name: "Open programs" }))
    .queryAllByRole("link")
    .map((link) => link.textContent);

describe("who a program is for", () => {
  it("is on its card, and nothing stands in for a page that doesn't say", () => {
    renderAt("", [
      item("east", { who: "A business on Buffalo's East Side." }),
      item("quiet"),
    ]);
    const table = screen.getByRole("table", { name: "Open programs" });
    expect(
      within(table).getByText("A business on Buffalo's East Side."),
    ).toBeInTheDocument();
  });
});

describe("the funding list's address", () => {
  beforeEach(() => window.localStorage.clear());

  it("round-trips every answer through the address", () => {
    const answers = {
      place: "erie",
      age: "under-4y",
      team: "up-to-5",
      raised: "none",
      sector: "software",
      mwbeCertified: false,
    } as const;
    expect(
      answersFromAddress({
        q: "",
        show: "all",
        ...addressFromAnswers(answers),
      }),
    ).toEqual(answers);
    expect(addressFromAnswers({})).toEqual({
      where: null,
      age: null,
      team: null,
      raised: null,
      does: null,
      mwbe: null,
    });
  });

  it("opens a shared link as it was sent: search, filter and answers", () => {
    renderAt("?q=county&where=erie");
    expect(
      screen.getByRole("searchbox", { name: "Filter programs" }),
    ).toHaveValue("county");
    expect(
      screen.getByRole("combobox", { name: "Where it’s based" }),
    ).toHaveValue("erie");
    expect(programs()).toEqual(["County Loan"]);
    // The search narrows the rows; the count is across every program.
    expect(
      screen.getByRole("region", { name: "Which programs fit you" }),
    ).toHaveTextContent("Check their page first: 2");
  });

  it("says to check their page, with what to look for, and never counts it as a fit", () => {
    renderAt("?where=chautauqua");
    const row = screen.getByRole("row", { name: /Noted Loan/u });
    expect(within(row).getByText("Check their page first")).toBeInTheDocument();
    expect(within(row).getByText("Not for retail.")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Stated rules fit 1" }),
    ).toHaveAttribute("href", "/funding?show=fits&where=chautauqua");
    expect(
      screen.getByRole("link", { name: "Check their page first 2" }),
    ).toHaveAttribute("href", "/funding?show=check&where=chautauqua");
  });

  it("says nothing about fit until something is answered", () => {
    renderAt("");
    expect(screen.queryByText(/Check their page first/u)).toBeNull();
    expect(screen.queryByText("Not for retail.")).toBeNull();
  });

  it("writes each change to the address and clears it on Any", async () => {
    const onUrlUpdate = renderAt("");
    fireEvent.change(
      screen.getByRole("searchbox", { name: "Filter programs" }),
      {
        target: { value: "pitch" },
      },
    );
    await waitFor(() =>
      expect(onUrlUpdate.mock.lastCall?.[0].searchParams.get("q")).toBe(
        "pitch",
      ),
    );

    // The questions fold behind one chip until it is pressed.
    fireEvent.click(screen.getByRole("button", { name: "Which fit you" }));
    const where = screen.getByRole("combobox", {
      name: "Where it’s based",
    });
    fireEvent.change(where, { target: { value: "chautauqua" } });
    await waitFor(() =>
      expect(onUrlUpdate.mock.lastCall?.[0].searchParams.get("where")).toBe(
        "chautauqua",
      ),
    );
    fireEvent.change(where, { target: { value: "" } });
    await waitFor(() =>
      expect(onUrlUpdate.mock.lastCall?.[0].searchParams.has("where")).toBe(
        false,
      ),
    );

    const competitions = screen.getByRole("link", { name: "Competitions 1" });
    // A chip is a link to the list it shows, so it opens in a new tab too.
    expect(competitions).toHaveAttribute("href", "/funding?show=competitions");
    fireEvent.click(competitions);
    await waitFor(() =>
      expect(onUrlUpdate.mock.lastCall?.[0].searchParams.get("show")).toBe(
        "competitions",
      ),
    );
  });

  it("asks plain questions, each starting at Any", () => {
    renderAt("");
    expect(
      screen.queryByRole("combobox", { name: "Where it’s based" }),
    ).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Which fit you" }));
    for (const name of [
      "Where it’s based",
      "How long it’s run",
      "Team, counting you",
      "Investment raised",
      "What it does",
      "NYS-certified minority- or women-owned",
    ]) {
      const question = screen.getByRole("combobox", { name });
      expect(question).toHaveValue("");
      expect(within(question).getAllByRole("option")[0]).toHaveTextContent(
        "Any",
      );
    }
  });

  it("brings back answers from an earlier visit only when the address has none", () => {
    window.localStorage.setItem(
      "buffalo-funding-fit",
      JSON.stringify({ place: "chautauqua" }),
    );
    renderAt("?where=erie");
    expect(
      screen.getByRole("combobox", { name: "Where it’s based" }),
    ).toHaveValue("erie");
  });

  it("shows who states that much, closest limit first, and who to ask", async () => {
    const gives = (least: number, most: number) => ({
      gives: { least, most, andLarger: false },
    });
    const onUrlUpdate = renderAt("?need=5000", [
      item("big", gives(0, 90_000)),
      item("small", { ...gives(0, 6_000), awardCatch: "Up to 40% of costs." }),
      item("floor", gives(50_000, 80_000)),
      item("silent"),
    ]);
    expect(programs()).toEqual(["Program small", "Program big"]);
    expect(screen.getByText("Up to 40% of costs.")).toBeInTheDocument();
    expect(
      within(
        screen.getByRole("table", { name: "Programs that don’t say how much" }),
      ).getAllByRole("link"),
    ).toHaveLength(1);
    const need = screen.getByRole("textbox", { name: "I need" });
    expect(need).toHaveValue("$5,000");
    fireEvent.change(need, { target: { value: "60k" } });
    await waitFor(() =>
      expect(onUrlUpdate.mock.lastCall?.[0].searchParams.get("need")).toBe(
        "60000",
      ),
    );
    expect(need).toHaveValue("60k");
    expect(programs()).toEqual(["Program floor", "Program big"]);
    fireEvent.change(need, { target: { value: "lots" } });
    expect(need).toHaveAttribute("aria-invalid", "true");
    expect(programs()).toHaveLength(4);
  });
});
