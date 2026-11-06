import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { meetsPasswordRules } from "@/auth/passwordPolicy";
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

  it("matches the sign-up password rule", () => {
    expect(meetsPasswordRules("Buffalo42")).toBe(true);
    expect(meetsPasswordRules("buffalo42")).toBe(false);
    expect(meetsPasswordRules("BUFFALO42")).toBe(false);
    expect(meetsPasswordRules("Buffalo")).toBe(false);
    expect(meetsPasswordRules("Buf42")).toBe(false);
  });
});
