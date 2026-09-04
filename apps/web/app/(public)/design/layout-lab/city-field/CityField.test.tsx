import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { CityField } from "./CityField";

describe("CityField", () => {
  it("switches four genuinely different study states through one identity ribbon", async () => {
    const user = userEvent.setup();
    render(<CityField />);

    expect(screen.getByText("INTERNAL STUDY")).toBeInTheDocument();
    expect(
      screen.getByRole("tablist", { name: "City Field study states" }),
    ).toBeVisible();
    expect(screen.getAllByRole("tab")).toHaveLength(4);
    expect(screen.getByRole("heading", { name: /CITY FIELD/i })).toBeVisible();

    await user.click(screen.getByRole("tab", { name: /J—014 Job/i }));
    expect(
      screen.getByRole("heading", { name: "Design systems technologist" }),
    ).toBeVisible();
    expect(screen.getByText("Organization-owned listing")).toBeInTheDocument();

    await user.click(screen.getByRole("tab", { name: /E—008 Event/i }));
    expect(
      screen.getByRole("heading", { name: "BUFFALO OPEN COFFEE CLUB" }),
    ).toBeVisible();
    expect(screen.getByText(/INDEPENDENTLY HOSTED/)).toBeInTheDocument();

    await user.click(screen.getByRole("tab", { name: /P—003 Project/i }));
    expect(
      screen.getByRole("heading", {
        name: "Make a public fabrication night possible.",
      }),
    ).toBeVisible();
    expect(
      screen.getByText(/Owner-controlled \/ private/i),
    ).toBeInTheDocument();
  });

  it("opens embedded field labels and keeps consequence links on live routes", async () => {
    const user = userEvent.setup();
    render(<CityField />);

    await user.click(
      screen.getByRole("button", {
        name: "Inspect Design systems technologist",
      }),
    );
    expect(screen.getByRole("tab", { name: /J—014 Job/i })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    expect(
      screen.getByRole("link", { name: /Open live Jobs/i }),
    ).toHaveAttribute("href", "/jobs");

    await user.click(screen.getByRole("tab", { name: /E—008 Event/i }));
    expect(
      screen.getByRole("link", { name: /Open live Events/i }),
    ).toHaveAttribute("href", "/events");
  });
});
