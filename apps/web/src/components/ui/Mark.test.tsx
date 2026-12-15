import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { Mark, monogram } from "./Mark";

describe("Mark", () => {
  it("shows the logo, named for the organization, at a fixed size", () => {
    render(
      <Mark name="Tapecon" src="/jobs/brands/tapecon-mark.png" size="sm" />,
    );
    const logo = screen.getByRole("img", { name: "Tapecon" });
    expect(logo).toHaveAttribute("src", "/jobs/brands/tapecon-mark.png");
    expect(logo).toHaveAttribute("width", "24");
    expect(logo).toHaveAttribute("height", "24");
    expect(logo).toHaveAttribute("loading", "lazy");
  });

  it("never draws letters in place of a logo", () => {
    const { container } = render(
      <Mark name="Rich Products" src="/jobs/sources/rich.webp" />,
    );
    expect(container.textContent).toBe("");
    expect(container.firstElementChild).not.toHaveAttribute("data-empty");
    fireEvent.load(screen.getByRole("img", { name: "Rich Products" }));
    expect(container.textContent).toBe("");
  });

  it("leaves an empty slot when there is no logo, or it never loads", () => {
    const { container, rerender } = render(<Mark name="Kaleida Health" />);
    expect(container).not.toHaveTextContent("KH");
    expect(container.firstElementChild).toHaveAttribute("data-empty", "");
    expect(screen.queryByRole("img")).toBeNull();

    rerender(<Mark name="Kaleida Health" src="/jobs/sources/gone.png" />);
    fireEvent.error(screen.getByRole("img", { name: "Kaleida Health" }));
    expect(screen.queryByRole("img")).toBeNull();
    expect(container.firstElementChild).toHaveAttribute("data-empty", "");
  });

  it("makes two letters from the name", () => {
    expect(monogram("Kaleida Health")).toBe("KH");
    expect(monogram("Wegmans")).toBe("WE");
    expect(monogram("WGRZ-TV / TEGNA")).toBe("WT");
  });
});
