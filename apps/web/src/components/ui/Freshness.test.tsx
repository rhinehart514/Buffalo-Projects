import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { Freshness } from "./Freshness";

describe("Freshness", () => {
  it("names every state as a word, never by the mark alone", () => {
    render(
      <>
        <Freshness state="new" />
        <Freshness state="current" />
        <Freshness state="stale" />
        <Freshness state="closed" />
      </>,
    );
    expect(screen.getByRole("img", { name: "New today" })).toBeTruthy();
    expect(
      screen.getByRole("img", { name: "Confirmed at the source" }),
    ).toBeTruthy();
    expect(
      screen.getByRole("img", { name: "Last confirmed on an earlier check" }),
    ).toBeTruthy();
    expect(screen.getByRole("img", { name: "Closed" })).toBeTruthy();
  });

  it("takes a specific word when the caller knows the time", () => {
    render(<Freshness state="current" label="Confirmed 06:12" />);
    expect(screen.getByRole("img", { name: "Confirmed 06:12" })).toBeTruthy();
  });
});
