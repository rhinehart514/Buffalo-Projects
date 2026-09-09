import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { RunYourOwn } from "../RunYourOwn";

describe("RunYourOwn", () => {
  it("opens and closes with the keyboard and hides collapsed content from focus", async () => {
    const user = userEvent.setup();
    render(<RunYourOwn />);
    const trigger = screen.getByRole("button", { name: "Run your own" });
    const panel = document.getElementById(
      trigger.getAttribute("aria-controls")!,
    );
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    expect(panel).toHaveAttribute("inert");
    expect(
      screen.queryByRole("link", { name: /Create your cohort/ }),
    ).toBeNull();
    trigger.focus();
    await user.keyboard("{Enter}");
    expect(trigger).toHaveAttribute("aria-expanded", "true");
    expect(panel).not.toHaveAttribute("inert");
    expect(
      screen.getByRole("link", { name: /Create your cohort/ }),
    ).toHaveAttribute("href", "/manage/cohorts?create=1");
    await user.keyboard(" ");
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    expect(panel).toHaveAttribute("inert");
    expect(trigger).toHaveFocus();
  });
});
