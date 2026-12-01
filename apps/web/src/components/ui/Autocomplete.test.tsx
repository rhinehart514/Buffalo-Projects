import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { Autocomplete } from "./Autocomplete";

describe("Autocomplete", () => {
  it("draws its text box as a field, with the Input primitive's treatment", () => {
    render(
      <Autocomplete.Root items={["Moog"]}>
        <Autocomplete.Input aria-label="Organization" className="caller" />
      </Autocomplete.Root>,
    );
    const input = screen.getByRole("combobox", { name: "Organization" });
    expect(input).toHaveClass("ui-input");
    expect(input).toHaveClass("caller");
  });
});
