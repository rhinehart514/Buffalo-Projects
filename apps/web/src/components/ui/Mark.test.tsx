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

  it("draws the letters until the logo has loaded, then only the logo", () => {
    const { container } = render(
      <Mark name="Rich Products" src="/jobs/sources/rich.webp" />,
    );
    expect(container).toHaveTextContent("RP");
    fireEvent.load(screen.getByRole("img", { name: "Rich Products" }));
    expect(container).not.toHaveTextContent("RP");
  });

  it("keeps the letters when there is no logo, or it never loads", () => {
    const { container, rerender } = render(<Mark name="Kaleida Health" />);
    expect(container).toHaveTextContent("KH");
    expect(screen.queryByRole("img")).toBeNull();

    rerender(<Mark name="Kaleida Health" src="/jobs/sources/gone.png" />);
    fireEvent.error(screen.getByRole("img", { name: "Kaleida Health" }));
    expect(screen.queryByRole("img")).toBeNull();
    expect(container).toHaveTextContent("KH");
  });

  it("makes two letters from the name", () => {
    expect(monogram("Kaleida Health")).toBe("KH");
    expect(monogram("Wegmans")).toBe("WE");
    expect(monogram("WGRZ-TV / TEGNA")).toBe("WT");
  });
});
