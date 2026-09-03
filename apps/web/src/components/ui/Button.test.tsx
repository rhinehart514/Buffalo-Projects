import { createRef } from "react";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { Button, ButtonLink } from "./Button";

describe("Button", () => {
  it("uses Base UI button behavior without losing native semantics", () => {
    const ref = createRef<HTMLButtonElement>();

    render(<Button ref={ref}>Save</Button>);

    const button = screen.getByRole("button", { name: "Save" });
    expect(button).toBe(ref.current);
    expect(button).toHaveAttribute("type", "button");
    expect(button).toHaveAttribute("data-slot", "button");
    expect(button.firstElementChild).toBeNull();
  });

  it("keeps a pending action named and unavailable", () => {
    render(<Button status="pending">Publishing</Button>);

    const button = screen.getByRole("button", { name: "Publishing" });
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute("aria-busy", "true");
    expect(button).toHaveAttribute("data-disabled", "");
    expect(button).toHaveAttribute("data-status", "pending");
  });

  it("gives styled links native link semantics", () => {
    const ref = createRef<HTMLAnchorElement>();

    render(
      <ButtonLink ref={ref} render={<a href="/jobs" data-router-link="" />}>
        Find work
      </ButtonLink>,
    );

    const link = screen.getByRole("link", { name: "Find work" });
    expect(link).toBe(ref.current);
    expect(link).toHaveAttribute("href", "/jobs");
    expect(link).toHaveAttribute("data-router-link", "");
    expect(link).not.toHaveAttribute("role", "button");
    expect(link).toHaveAttribute("data-slot", "button-link");
  });
});
