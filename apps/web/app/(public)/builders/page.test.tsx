import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import BuildersPage from "./page";

import { NextRouterFrame } from "@/test/NextRouterFrame";

function open() {
  render(
    <NextRouterFrame pathname="/builders">
      <BuildersPage />
    </NextRouterFrame>,
  );
}

describe("/builders", () => {
  it("leads with the paste box, which checks an address", () => {
    open();
    const box = screen.getByRole("textbox", {
      name: "A repository or site you made",
    });
    expect(box).toHaveAttribute("name", "address");
    expect(box.closest("form")).toHaveAttribute("action", "/check");
  });

  it("says what happens after the paste, with a way back in, and lists nobody", () => {
    open();
    const steps = screen.getByRole("list", { name: "What you get" });
    expect(steps).toHaveTextContent("See it checked.");
    expect(steps).toHaveTextContent("Continue with GitHub.");
    expect(steps).toHaveTextContent("Connect your agent.");
    expect(screen.getByRole("link", { name: "Sign in" })).toHaveAttribute(
      "href",
      "/signin",
    );
    expect(screen.queryByRole("link", { name: "More builders" })).toBeNull();
  });
});
