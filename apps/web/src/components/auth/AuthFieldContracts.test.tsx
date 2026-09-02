import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { PasswordStrengthIndicator } from "./PasswordStrengthIndicator";

describe("auth field contracts", () => {
  it("announces password strength and keeps requirements textual", () => {
    render(<PasswordStrengthIndicator password="Buffalo42" />);

    expect(screen.getByRole("meter")).toHaveAttribute("aria-valuenow", "4");
    expect(screen.getByRole("meter")).toHaveAccessibleName(
      "Password strength: Strong",
    );
    expect(screen.getAllByText("met")).toHaveLength(4);
  });
});
