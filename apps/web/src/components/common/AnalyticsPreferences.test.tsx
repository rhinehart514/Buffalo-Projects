import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";

import { analyticsChoiceHeaders } from "@/services/analyticsConsent";

import { AnalyticsPreferences } from "./AnalyticsPreferences";

afterEach(() => localStorage.clear());

describe("analytics preferences", () => {
  it("lets a visitor withdraw a previous choice and notifies other measurement clients", async () => {
    const user = userEvent.setup();
    render(<AnalyticsPreferences />);
    await user.click(screen.getByRole("button", { name: "Allow analytics" }));
    expect(screen.getByRole("status")).toHaveTextContent("allowed");
    await user.click(
      screen.getByRole("button", { name: "Turn analytics off" }),
    );
    expect(screen.getByRole("status")).toHaveTextContent("off");
    expect(analyticsChoiceHeaders()).toEqual({
      "x-analytics-consent": "denied",
    });
  });
});
