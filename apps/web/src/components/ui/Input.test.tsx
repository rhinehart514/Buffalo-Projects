import { createRef } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { Input } from "./Input";

describe("Input surface treatments", () => {
  it("preserves the default field treatment", () => {
    render(<Input aria-label="Default field" />);
    expect(screen.getByRole("textbox")).toHaveClass("ui-input");
  });

  it("retains material CSS, native validation, refs and change events", () => {
    const ref = createRef<HTMLInputElement>();
    const onChange = vi.fn();
    render(
      <Input
        variant="surface"
        ref={ref}
        className="sheet-email"
        type="email"
        aria-label="Email"
        required
        onChange={onChange}
      />,
    );
    const input = screen.getByRole("textbox", { name: "Email" });
    expect(input).toBe(ref.current);
    expect(input).toHaveAttribute("data-slot", "input");
    expect(input).toHaveClass("sheet-email");
    expect(input).not.toHaveClass("ui-input");
    expect(input).toBeRequired();
    fireEvent.change(input, { target: { value: "builder@example.com" } });
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(input).toHaveValue("builder@example.com");
  });

  it("preserves a controlled radio's checked state and native input", () => {
    const onChange = vi.fn();
    render(
      <Input
        variant="surface"
        type="radio"
        name="when"
        value="live"
        checked
        aria-label="Live"
        onChange={onChange}
      />,
    );
    const radio = screen.getByRole("radio", { name: "Live" });
    expect(radio).toBeChecked();
    expect(radio).toHaveAttribute("name", "when");
  });
});
