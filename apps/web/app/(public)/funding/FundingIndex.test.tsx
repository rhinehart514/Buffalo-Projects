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
  kind: "Loan",
  group: "money",
  award: null,
  when: "Rolling",
  whenSort: "1",
  dueSoon: false,
  noEquity: false,
  searchText: `program ${id}`,
  rules: [],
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
  item("pitch", {
    name: "Pitch Night",
    group: "competitions",
    searchText: "pitch night",
  }),
];

function renderAt(searchParams: string) {
  const onUrlUpdate = vi.fn<(event: UrlUpdateEvent) => void>();
  render(<FundingIndex items={items} />, {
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
      screen.getByRole("searchbox", { name: "Search programs" }),
    ).toHaveValue("county");
    expect(
      screen.getByRole("combobox", { name: "Where is your company?" }),
    ).toHaveValue("erie");
    expect(programs()).toEqual(["County Loan"]);
    // The search narrows the rows; the count is across every program.
    expect(screen.getByText("1 open to you")).toBeInTheDocument();
  });

  it("writes each change to the address and clears it on Any", async () => {
    const onUrlUpdate = renderAt("");
    fireEvent.change(
      screen.getByRole("searchbox", { name: "Search programs" }),
      {
        target: { value: "pitch" },
      },
    );
    await waitFor(() =>
      expect(onUrlUpdate.mock.lastCall?.[0].searchParams.get("q")).toBe(
        "pitch",
      ),
    );

    const where = screen.getByRole("combobox", {
      name: "Where is your company?",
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

    fireEvent.click(screen.getByRole("button", { name: "Competitions" }));
    await waitFor(() =>
      expect(onUrlUpdate.mock.lastCall?.[0].searchParams.get("show")).toBe(
        "competitions",
      ),
    );
  });

  it("asks plain questions, each starting at Any", () => {
    renderAt("");
    for (const name of [
      "Where is your company?",
      "How long has it been running?",
      "How many people work on it, counting you?",
      "How much investment has it raised?",
      "What does it do?",
      "Is it certified by New York State as minority- or women-owned?",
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
      screen.getByRole("combobox", { name: "Where is your company?" }),
    ).toHaveValue("erie");
  });
});
