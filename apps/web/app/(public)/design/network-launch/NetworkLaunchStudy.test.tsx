import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { NetworkLaunchStudy } from "./NetworkLaunchStudy";

describe("NetworkLaunchStudy", () => {
  it("compares the three directions and subjects", async () => {
    const user = userEvent.setup();
    render(<NetworkLaunchStudy />);

    expect(screen.getByRole("heading", { name: "ARCA" })).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Space" }));
    expect(screen.getByRole("heading", { name: "469 Franklin" })).toBeVisible();
    await user.click(
      screen.getByRole("button", { name: /The publishing desk/i }),
    );
    expect(
      screen.getByRole("link", { name: /Open managed resources/i }),
    ).toHaveAttribute("href", "/manage");
  });

  it("routes profile publication into the authenticated settings journey", async () => {
    const user = userEvent.setup();
    render(<NetworkLaunchStudy />);

    await user.click(screen.getByRole("button", { name: "Profile" }));
    expect(
      screen.getByRole("link", { name: /Prepare your profile/i }),
    ).toHaveAttribute("href", "/app/settings#privacy");
  });
});
