import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { ShippedTile } from "../ShippedTile";

describe("ShippedTile", () => {
  it("lists ships with their week and replies", () => {
    render(
      <ShippedTile
        ships={[
          {
            id: "a",
            what: "a class review site",
            ask: null,
            link: "https://example.com/",
            week: "2026-10-20",
            feedbackCount: 2,
          },
        ]}
      />,
    );
    expect(
      screen.getByRole("link", { name: "a class review site" }),
    ).toHaveAttribute("href", "https://example.com/");
    expect(screen.getByText(/2 replies/)).toBeInTheDocument();
  });

  it("renders nothing without ships", () => {
    const { container } = render(<ShippedTile ships={[]} />);
    expect(container).toBeEmptyDOMElement();
  });
});
