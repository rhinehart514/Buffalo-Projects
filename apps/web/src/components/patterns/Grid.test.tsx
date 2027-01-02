import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { NuqsTestingAdapter, type UrlUpdateEvent } from "nuqs/adapters/testing";
import { describe, expect, it, vi } from "vitest";

import {
  Grid,
  nextSort,
  type GridColumn,
  type GridProps,
  type GridRow,
} from "./Grid";

type Column = "role" | "employer" | "pay";

const COLUMNS: readonly GridColumn<Column>[] = [
  { key: "role", header: "Role", width: "fill", sortable: true },
  { key: "employer", header: "Employer", width: "md", sortable: true },
  {
    key: "pay",
    header: "Pay",
    width: "md",
    numeric: true,
    sortable: true,
    sortFirst: "desc",
  },
];

function row(
  id: string,
  role: string,
  employer: string,
  pay: number | null,
): GridRow<Column> {
  return {
    id,
    label: `${role} at ${employer}`,
    href: `/jobs/${id}`,
    cells: {
      role: <a href={`/jobs/${id}`}>{role}</a>,
      employer,
      pay: pay === null ? "Not posted" : `$${pay.toLocaleString("en-US")}`,
    },
    sort: { role, employer, pay },
    actions: [
      {
        label: "Apply at source",
        href: `https://example.com/${id}`,
        outbound: { goPath: `/go/job/${id}` },
      },
    ],
  };
}

const ROWS = [
  row("nurse", "Registered Nurse", "Lakeside Health", 82_000),
  row("welder", "Welder", "North Fabrication", null),
  row("analyst", "Data Analyst", "Acme Robotics", 95_000),
];

function renderGrid(
  props: Partial<GridProps<Column>> = {},
  url: { search?: string; onUrlUpdate?: (event: UrlUpdateEvent) => void } = {},
) {
  return render(
    <NuqsTestingAdapter
      searchParams={url.search ?? ""}
      onUrlUpdate={url.onUrlUpdate}
      hasMemory
    >
      <Grid
        label="Openings"
        columns={COLUMNS}
        rows={ROWS}
        bulk={[{ kind: "copy-links", label: "Copy links" }]}
        numbered
        {...props}
      />
    </NuqsTestingAdapter>,
  );
}

function bodyRows() {
  const table = screen.getByRole("table", { name: "Openings" });
  return within(table)
    .getAllByRole("row")
    .filter((element) => element.hasAttribute("data-row"));
}

describe("Grid", () => {
  it("works on a page without an address-state provider when nothing sorts", () => {
    render(
      <Grid
        label="Openings"
        look="table"
        columns={COLUMNS.map((column) => ({ ...column, sortable: false }))}
        rows={ROWS}
      />,
    );
    expect(screen.getByRole("link", { name: "Welder" })).toBeVisible();
  });

  it("is a table with a number, a checkbox and the row's actions on every row", () => {
    renderGrid();
    const rows = bodyRows();
    expect(rows).toHaveLength(3);
    expect(rows[0]).toHaveAttribute("data-listing");
    expect(within(rows[0]!).getByText("1")).toBeInTheDocument();
    expect(
      within(rows[0]!).getByRole("checkbox", {
        name: "Select Registered Nurse at Lakeside Health",
      }),
    ).toBeInTheDocument();
    const apply = within(rows[0]!).getByRole("link", {
      name: "Apply at source",
    });
    expect(apply).toHaveAttribute("href", "/go/job/nurse");
    expect(apply).toHaveAttribute(
      "data-outbound-url",
      "https://example.com/nurse",
    );
  });

  it("keeps a row to two actions", () => {
    const action = { label: "Apply", href: "/a" };
    renderGrid({
      rows: [
        {
          ...ROWS[0]!,
          // @ts-expect-error: a row takes at most two actions.
          actions: [
            action,
            { ...action, label: "Save" },
            { ...action, label: "Share" },
          ],
        },
      ],
    });
    expect(
      within(bodyRows()[0]!).getAllByRole("link", { name: /Apply|Save|Share/ }),
    ).toHaveLength(2);
  });

  it("selects rows into a bar of actions, and Escape clears it", async () => {
    const user = userEvent.setup();
    renderGrid();
    expect(
      screen.queryByRole("toolbar", { name: "Selected rows" }),
    ).not.toBeInTheDocument();

    await user.click(
      screen.getByRole("checkbox", {
        name: "Select Welder at North Fabrication",
      }),
    );
    const bar = screen.getByRole("toolbar", { name: "Selected rows" });
    expect(bar).toHaveTextContent("1 selected");
    expect(bodyRows()[1]).toHaveAttribute("data-selected");

    await user.click(
      screen.getByRole("checkbox", { name: "Select every row" }),
    );
    expect(bar).toHaveTextContent("3 selected");

    await user.keyboard("{Escape}");
    expect(
      screen.queryByRole("toolbar", { name: "Selected rows" }),
    ).not.toBeInTheDocument();
  });

  it("moves with J and K and ticks the focused row with X", async () => {
    const user = userEvent.setup();
    renderGrid();
    const [first, second] = bodyRows();
    expect(first).toHaveAttribute("tabindex", "0");
    expect(second).toHaveAttribute("tabindex", "-1");

    first!.focus();
    await user.keyboard("j");
    expect(second).toHaveFocus();
    await user.keyboard("x");
    expect(second).toHaveAttribute("data-selected");
    await user.keyboard("k");
    expect(first).toHaveFocus();
    expect(first).toHaveAttribute("tabindex", "0");
  });

  it("sorts from the address and writes a new sort back to it", async () => {
    const user = userEvent.setup();
    const onUrlUpdate = vi.fn<(event: UrlUpdateEvent) => void>();
    renderGrid({}, { search: "?sort=employer", onUrlUpdate });
    expect(
      bodyRows().map((element) => element.getAttribute("aria-label")),
    ).toEqual([
      "Data Analyst at Acme Robotics",
      "Registered Nurse at Lakeside Health",
      "Welder at North Fabrication",
    ]);
    expect(
      screen.getByRole("columnheader", { name: "Employer" }),
    ).toHaveAttribute("aria-sort", "ascending");

    // Pay sorts high to low first; a row without pay stays last.
    await user.click(screen.getByRole("button", { name: "Pay" }));
    expect(onUrlUpdate).toHaveBeenLastCalledWith(
      expect.objectContaining({ queryString: "?sort=-pay" }),
    );
    expect(screen.getByRole("columnheader", { name: "Pay" })).toHaveAttribute(
      "aria-sort",
      "descending",
    );
    expect(
      bodyRows().map((element) => element.getAttribute("aria-label")),
    ).toEqual([
      "Data Analyst at Acme Robotics",
      "Registered Nurse at Lakeside Health",
      "Welder at North Fabrication",
    ]);
    expect(within(bodyRows()[0]!).getByText("1")).toBeInTheDocument();
  });

  it("cycles a column through its first order, the other, then the page's own", () => {
    expect(nextSort(null, "pay", "desc")).toEqual({
      key: "pay",
      direction: "desc",
    });
    expect(nextSort({ key: "pay", direction: "desc" }, "pay", "desc")).toEqual({
      key: "pay",
      direction: "asc",
    });
    expect(
      nextSort({ key: "pay", direction: "asc" }, "pay", "desc"),
    ).toBeNull();
    expect(nextSort({ key: "pay", direction: "asc" }, "role")).toEqual({
      key: "role",
      direction: "asc",
    });
  });

  it("opens a row's record beside it at the record's address, and Escape gives focus back", async () => {
    const user = userEvent.setup();
    window.history.replaceState(null, "", "/jobs/full-time/amherst");
    const peek = vi.fn((href: string) =>
      Promise.resolve(<p>Record for {href}</p>),
    );
    renderGrid({ peek });
    const second = bodyRows()[1]!;
    second.focus();
    await user.keyboard(" ");

    const panel = await screen.findByRole("dialog", {
      name: "Welder at North Fabrication",
    });
    expect(peek).toHaveBeenCalledWith("/jobs/welder");
    expect(
      await within(panel).findByText("Record for /jobs/welder"),
    ).toBeInTheDocument();
    expect(window.location.pathname).toBe("/jobs/welder");
    expect(second).toHaveAttribute("data-opened");

    await user.keyboard("{Escape}");
    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );
    await waitFor(() =>
      expect(window.location.pathname).toBe("/jobs/full-time/amherst"),
    );
    expect(second).toHaveFocus();
  });

  it("names the record once on a phone: the sheet's title is for screen readers", async () => {
    const user = userEvent.setup();
    window.history.replaceState(null, "", "/jobs/remote");
    const phone = vi.spyOn(window, "matchMedia").mockImplementation(
      (query: string) =>
        ({
          matches: true,
          media: query,
          onchange: null,
          addEventListener: () => undefined,
          removeEventListener: () => undefined,
          addListener: () => undefined,
          removeListener: () => undefined,
          dispatchEvent: () => false,
        }) as MediaQueryList,
    );
    try {
      const peek = vi.fn(() => Promise.resolve(<h2>Welder</h2>));
      renderGrid({ peek });
      const second = bodyRows()[1]!;
      second.focus();
      await user.keyboard(" ");
      const sheet = await screen.findByRole("dialog", {
        name: "Welder at North Fabrication",
      });
      await within(sheet).findByRole("heading", { name: "Welder" });
      // The record's own heading is the one a reader sees.
      expect(
        within(sheet).getByText("Welder at North Fabrication"),
      ).toHaveClass("sr-only");
    } finally {
      phone.mockRestore();
    }
  });

  it("opens the record from a plain click on the row's own link, not a new-tab click", async () => {
    const user = userEvent.setup();
    window.history.replaceState(null, "", "/jobs/remote");
    const peek = vi.fn(() => Promise.resolve(<p>Record</p>));
    renderGrid({ peek });
    await user.click(screen.getByRole("link", { name: "Data Analyst" }));
    expect(
      await screen.findByRole("dialog", {
        name: "Data Analyst at Acme Robotics",
      }),
    ).toBeInTheDocument();
    expect(peek).toHaveBeenCalledWith("/jobs/analyst");
  });

  it("shows what the row said at once while the rest of the record loads", async () => {
    const user = userEvent.setup();
    window.history.replaceState(null, "", "/jobs/remote");
    let land: (node: React.ReactNode) => void = () => undefined;
    const peek = vi.fn(
      () =>
        new Promise<React.ReactNode>((resolve) => {
          land = resolve;
        }),
    );
    renderGrid({
      peek,
      rows: [
        {
          ...row("analyst", "Data Analyst", "Acme Robotics", 95_000),
          title: "Data Analyst",
        },
      ],
    });
    await user.click(screen.getByRole("link", { name: "Data Analyst" }));
    const panel = await screen.findByRole("dialog", {
      name: "Data Analyst at Acme Robotics",
    });
    // Before the server answers: the name, the employer and the pay.
    expect(
      within(panel).getByRole("heading", { name: "Data Analyst" }),
    ).toBeInTheDocument();
    expect(within(panel).getByText("Acme Robotics")).toBeInTheDocument();
    expect(within(panel).getByText("$95,000")).toBeInTheDocument();
    land(<p>Full record</p>);
    expect(await within(panel).findByText("Full record")).toBeInTheDocument();
  });

  it("asks for a record while a pointer rests on its row, once", async () => {
    window.history.replaceState(null, "", "/jobs/remote");
    const hover = vi.spyOn(window, "matchMedia").mockImplementation(
      (query: string) =>
        ({
          matches: query === "(hover: hover)",
          media: query,
          onchange: null,
          addEventListener: () => undefined,
          removeEventListener: () => undefined,
          addListener: () => undefined,
          removeListener: () => undefined,
          dispatchEvent: () => false,
        }) as MediaQueryList,
    );
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
      const peek = vi.fn(() => Promise.resolve(<p>Record</p>));
      renderGrid({ peek });
      await user.hover(screen.getByRole("link", { name: "Data Analyst" }));
      await vi.advanceTimersByTimeAsync(200);
      expect(peek).toHaveBeenCalledWith("/jobs/analyst");
      await user.click(screen.getByRole("link", { name: "Data Analyst" }));
      expect(await screen.findByText("Record")).toBeInTheDocument();
      // The click used the record already on its way.
      expect(peek).toHaveBeenCalledTimes(1);
    } finally {
      vi.useRealTimers();
      hover.mockRestore();
    }
  });

  it("steps into the list on J from anywhere on the page", async () => {
    const user = userEvent.setup();
    renderGrid();
    (document.activeElement as HTMLElement | null)?.blur();
    await user.keyboard("j");
    expect(bodyRows()[0]).toHaveFocus();
  });

  it("folds grouped rows but keeps every link in the page", async () => {
    const user = userEvent.setup();
    renderGrid({
      rows: [
        {
          id: "group",
          label: "Nurse, 2 openings",
          cells: {
            role: "Nurse, 2 openings",
            employer: "Lakeside Health",
            pay: "",
          },
          rows: [
            ROWS[0]!,
            { ...ROWS[0]!, id: "nurse-2", href: "/jobs/nurse-2" },
          ],
        },
      ],
    });
    const children = screen
      .getAllByRole("row", { hidden: true })
      .filter((element) => element.hasAttribute("data-depth"));
    expect(children).toHaveLength(2);
    expect(children[0]).not.toBeVisible();
    expect(children[0]!.querySelector('a[href="/jobs/nurse"]')).not.toBeNull();

    await user.click(
      screen.getByRole("button", { name: "Show 2 in Nurse, 2 openings" }),
    );
    expect(children[0]).toBeVisible();
    expect(
      screen.getByRole("button", { name: "Hide 2 in Nurse, 2 openings" }),
    ).toHaveAttribute("aria-expanded", "true");
  });

  it("says what is missing when empty, holds its columns while loading, and offers a retry on error", async () => {
    const user = userEvent.setup();
    const { rerender } = renderGrid({
      rows: [],
      empty: { title: "No openings in Amherst right now" },
    });
    expect(
      screen.getByText("No openings in Amherst right now"),
    ).toBeInTheDocument();

    const wrap = (props: Partial<GridProps<Column>>) => (
      <NuqsTestingAdapter>
        <Grid label="Openings" columns={COLUMNS} rows={[]} {...props} />
      </NuqsTestingAdapter>
    );
    rerender(wrap({ state: { kind: "loading", rows: 4 } }));
    expect(screen.getByRole("table", { name: "Openings" })).toHaveAttribute(
      "aria-busy",
      "true",
    );
    expect(screen.getAllByRole("columnheader")).toHaveLength(3);

    const retry = vi.fn();
    rerender(
      wrap({ state: { kind: "error", title: "Openings did not load", retry } }),
    );
    expect(screen.getByText("Openings did not load")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(retry).toHaveBeenCalled();
  });
});
