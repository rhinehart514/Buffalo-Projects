import { createRef } from "react";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { Button, ButtonLink } from "./Button";

describe("Button", () => {
  it("draws the profile's move as a plain button with its key and working word", () => {
    const { rerender } = render(
      <Button variant="move" hint="↵">
        Send
      </Button>,
    );
    const move = screen.getByRole("button", { name: "Send" });
    expect(move).toHaveAttribute("data-variant", "move");
    expect(move).toHaveAttribute("type", "button");
    expect(move).not.toHaveAttribute("data-slot");
    expect(move).not.toHaveAttribute("data-pending");
    expect(move.querySelector("kbd")).toHaveAttribute("data-on", "blue");

    rerender(
      <Button variant="move" hint="↵" working="Sending">
        Send
      </Button>,
    );
    const working = screen.getByRole("button", { name: "Sending" });
    expect(working).toBeDisabled();
    expect(working).toHaveAttribute("data-pending", "");
    expect(working.querySelector("kbd")).toBeNull();
  });

  it("draws the quiet move small, with an uncut key", () => {
    render(
      <Button variant="move-quiet" size="sm" hint="e" type="submit">
        Edit
      </Button>,
    );
    const quiet = screen.getByRole("button", { name: "Edit" });
    expect(quiet).toHaveAttribute("data-variant", "move-quiet");
    expect(quiet).toHaveAttribute("data-size", "small");
    expect(quiet).toHaveAttribute("type", "submit");
    expect(quiet.querySelector("kbd")).not.toHaveAttribute("data-on");
  });

  it("keeps a material surface's CSS while preserving disabled button behavior", () => {
    const ref = createRef<HTMLButtonElement>();
    render(
      <Button variant="surface" className="folder-key" disabled ref={ref}>
        Open folder
      </Button>,
    );
    const button = screen.getByRole("button", { name: "Open folder" });
    expect(button).toBe(ref.current);
    expect(button).toHaveAttribute("data-slot", "button");
    expect(button).toHaveAttribute("data-variant", "surface");
    expect(button).toHaveClass("folder-key");
    expect(button).not.toHaveClass("ui-action");
    expect(button).toBeDisabled();
  });
  it("uses Base UI button behavior without losing native semantics", () => {
    const ref = createRef<HTMLButtonElement>();

    render(<Button ref={ref}>Save</Button>);

    const button = screen.getByRole("button", { name: "Save" });
    expect(button).toBe(ref.current);
    expect(button).toHaveAttribute("type", "button");
    expect(button).toHaveAttribute("data-slot", "button");
    expect(button).toHaveAccessibleName("Save");
  });

  it("keeps a pending action named and unavailable", () => {
    render(<Button status="pending">Publishing</Button>);

    const button = screen.getByRole("button", { name: "Publishing" });
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute("aria-busy", "true");
    expect(button).toHaveAttribute("data-disabled", "");
    expect(button).toHaveAttribute("data-status", "pending");
    expect(button.querySelector(".animate-spin")).toHaveClass(
      "motion-reduce:animate-none",
    );
  });

  it("replaces changing action labels as intact text", () => {
    const { rerender } = render(<Button>Save Project</Button>);
    rerender(<Button status="pending">Saving…</Button>);
    const button = screen.getByRole("button", { name: "Saving…" });
    expect(button.textContent).toBe("Saving…");
    expect(button.querySelector('[data-slot="text-morph"]')).toBeNull();
    rerender(<Button status="success">Saved</Button>);
    expect(button.textContent).toBe("Saved");
    expect(button).toHaveAccessibleName("Saved");
  });

  it("preserves busy semantics supplied by a caller", () => {
    render(
      <Button aria-busy disabled>
        Sending…
      </Button>,
    );
    expect(screen.getByRole("button", { name: "Sending…" })).toHaveAttribute(
      "aria-busy",
      "true",
    );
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
