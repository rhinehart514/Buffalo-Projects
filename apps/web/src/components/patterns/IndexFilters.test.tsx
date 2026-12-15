import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { IndexFilters } from "./IndexFilters";

import { COUNT_EVENT } from "@/components/ui/RollingNumber";

const FILTERS = [
  { href: "/jobs", label: "All", count: 3 },
  { href: "/jobs?show=remote", label: "Remote", count: 1, tag: "remote" },
] as const;

function page(current: string) {
  return render(
    <div data-layout="index">
      <IndexFilters label="Show" current={current} filters={FILTERS} />
      <ul>
        <li data-tags="remote pay">Remote role</li>
        <li data-tags="pay">Office role</li>
        <li data-tags="">Unpaid role</li>
      </ul>
    </div>,
  );
}

/** Presses a chip the way a reader does, without leaving the test page. */
function press(name: RegExp) {
  const link = screen.getByRole("link", { name });
  // What is under test is the answer before the next page lands, so the
  // move itself is stopped (Next's link skips a prevented click).
  link.addEventListener("click", (event) => event.preventDefault(), {
    once: true,
  });
  fireEvent.click(link);
}

const counts: number[] = [];
const onCount = (event: Event) => {
  if (event instanceof CustomEvent && Number.isFinite(event.detail)) {
    counts.push(Number(event.detail));
  }
};

afterEach(() => {
  window.removeEventListener(COUNT_EVENT, onCount);
  counts.length = 0;
});

describe("IndexFilters", () => {
  it("answers a pressed chip before the narrowed list arrives", () => {
    window.addEventListener(COUNT_EVENT, onCount);
    page("/jobs");
    press(/Remote/u);

    expect(screen.getByRole("link", { name: /Remote/u })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(screen.getByRole("link", { name: /All/u })).not.toHaveAttribute(
      "aria-current",
    );
    expect(screen.getByText("Remote role")).toBeVisible();
    expect(screen.getByText("Office role")).not.toBeVisible();
    expect(screen.getByText("Unpaid role")).not.toBeVisible();
    // The page's count is told the chip's number at once.
    expect(counts).toEqual([1]);
  });

  it("leaves the rows alone for a chip without a tag", () => {
    page("/jobs?show=remote");
    press(/All/u);
    expect(screen.getByText("Office role")).toBeVisible();
  });

  it("does nothing for the chip already on", () => {
    window.addEventListener(COUNT_EVENT, onCount);
    page("/jobs");
    press(/All/u);
    expect(counts).toEqual([]);
    expect(screen.getByText("Office role")).toBeVisible();
  });
});
