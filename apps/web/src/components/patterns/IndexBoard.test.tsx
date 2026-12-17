import { render, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { IndexGroup, IndexNew, IndexRow, IndexTile } from "./IndexPage";
import { Note } from "./Note";

import { NextRouterFrame } from "@/test/NextRouterFrame";

function rows(count: number) {
  return Array.from({ length: count }, (_, i) => (
    <IndexRow
      key={i}
      href={`/jobs/${i}`}
      mark={<IndexTile>·</IndexTile>}
      title={`Employer ${i}`}
      meta={
        <>
          Healthcare · 3 open <IndexNew>· 1 new</IndexNew>
        </>
      }
      right="Care Coordinator · $21–27/hr"
      rightDetail="Newest · today"
      action={<a href={`/jobs?employer=${i}`}>See 3</a>}
    />
  ));
}

describe("the board's IndexGroup", () => {
  it("heads the group with its count and order, shows five rows, and folds the rest under its own words", () => {
    render(
      <NextRouterFrame pathname="/jobs">
        <IndexGroup
          id="posting"
          look="board"
          title="Posting this week"
          count={7}
          order="Most new since Monday first"
          moreLabel={(left) => `${left} more employers`}
          rows={rows(7)}
        />
      </NextRouterFrame>,
    );
    const group = screen.getByRole("region", { name: "Posting this week 7" });
    expect(within(group).getByText("Most new since Monday first")).toBeTruthy();
    const lists = within(group).getAllByRole("list", { hidden: true });
    expect(within(lists[0]!).getAllByRole("listitem")).toHaveLength(5);
    expect(within(group).getByText("Show 2 more employers")).toBeTruthy();
    // Each row's own action sits beside, not inside, the row's link.
    const row = within(lists[0]!).getAllByRole("listitem")[0]!;
    expect(
      within(row).getByRole("link", { name: /Employer 0/u }),
    ).toHaveAttribute("href", "/jobs/0");
    expect(within(row).getByRole("link", { name: "See 3" })).toBeTruthy();
    expect(within(row).getByText("Newest · today")).toBeTruthy();
  });
});

describe("Note", () => {
  it("announces an error and reads the other tones in place", () => {
    render(
      <>
        <Note tone="error">3:20 was just taken.</Note>
        <Note tone="done">Booked for 3:20 PM.</Note>
      </>,
    );
    expect(screen.getByRole("alert").textContent).toContain(
      "3:20 was just taken.",
    );
    expect(screen.getAllByRole("alert")).toHaveLength(1);
  });
});
