import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { HoverGround } from "./HoverGround";

function List() {
  return (
    <HoverGround>
      <ul>
        <li data-listing="">
          <a href="#one">One</a>
        </li>
        <li data-listing="">
          <a href="#two">Two</a>
        </li>
      </ul>
      <p>Not a row</p>
    </HoverGround>
  );
}

const root = () =>
  document.querySelector<HTMLElement>('[data-slot="hover-ground"]')!;

describe("HoverGround", () => {
  it("grounds the row under the pointer and lets go off a row", () => {
    render(<List />);
    fireEvent.pointerOver(screen.getByText("Two"), { pointerType: "mouse" });
    expect(root().hasAttribute("data-grounded")).toBe(true);
    fireEvent.pointerOver(screen.getByText("Not a row"), {
      pointerType: "mouse",
    });
    expect(root().hasAttribute("data-grounded")).toBe(false);
  });

  it("follows keyboard focus and clears when focus leaves", () => {
    render(
      <>
        <List />
        <button type="button">Outside</button>
      </>,
    );
    screen.getByText("One").focus();
    expect(root().hasAttribute("data-grounded")).toBe(true);
    screen.getByText("Outside").focus();
    expect(root().hasAttribute("data-grounded")).toBe(false);
  });

  it("ignores touch so a tap never leaves a ground behind", () => {
    render(<List />);
    fireEvent.pointerOver(screen.getByText("One"), { pointerType: "touch" });
    expect(root().hasAttribute("data-grounded")).toBe(false);
  });

  it("glides between rows under the pointer but lands on keyboard focus", () => {
    render(<List />);
    fireEvent.pointerOver(screen.getByText("One"), { pointerType: "mouse" });
    expect(root().hasAttribute("data-glide")).toBe(false);
    fireEvent.pointerOver(screen.getByText("Two"), { pointerType: "mouse" });
    expect(root().hasAttribute("data-glide")).toBe(true);
    screen.getByText("One").focus();
    expect(root().hasAttribute("data-glide")).toBe(false);
    expect(root().hasAttribute("data-grounded")).toBe(true);
  });

  it("places the ground without restyling the rows", () => {
    render(<List />);
    const ground = root().querySelector<HTMLElement>(":scope > [aria-hidden]")!;
    const row = screen.getByText("Two").closest("li")!;
    row.style.borderTopLeftRadius = "7px";
    row.getBoundingClientRect = () => new DOMRect(8, 40, 300, 32);
    fireEvent.pointerOver(row, { pointerType: "mouse" });
    const placed = [
      "--ground-x",
      "--ground-y",
      "--ground-w",
      "--ground-h",
      "--radius-hovered",
    ].map((name) => ground.style.getPropertyValue(name));
    expect(placed).toEqual(["8px", "40px", "300px", "32px", "7px"]);
    // Custom properties inherit: one written on the wrapper makes the browser
    // recalculate style for every element in the list on every row.
    expect(root().getAttribute("style")).toBeNull();
  });
});
