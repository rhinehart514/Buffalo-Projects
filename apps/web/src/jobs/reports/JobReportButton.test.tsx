import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { JobReportButton } from "./JobReportButton";

beforeEach(() => {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => Response.json({ status: "received" }, { status: 201 })),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("JobReportButton", () => {
  it("opens, takes one reason and an optional note, and confirms", async () => {
    const user = userEvent.setup();
    render(<JobReportButton jobId="acv-auctions-support-abc" />);

    const toggle = screen.getByRole("button", { name: "Something wrong?" });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    await user.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "true");

    const group = screen.getByRole("group", {
      name: "What looks wrong with this listing?",
    });
    expect(group).toBeVisible();
    for (const label of [
      "Closed or link doesn't work",
      "Wrong pay",
      "Wrong location",
      "Wrong date",
      "Not a real job",
      "Other",
    ]) {
      expect(screen.getByRole("radio", { name: label })).toBeVisible();
    }

    const send = screen.getByRole("button", { name: "Send report" });
    expect(send).toBeDisabled();
    await user.click(screen.getByRole("radio", { name: "Wrong pay" }));
    const note = screen.getByLabelText("Anything else? (optional)");
    expect(note).toHaveAttribute("maxLength", "500");
    await user.type(note, "Says $18, listing says $22");
    expect(screen.getByText("26/500")).toBeVisible();
    await user.click(send);

    expect(await screen.findByRole("status")).toHaveTextContent(
      "Thanks. We'll check this listing.",
    );
    expect(fetch).toHaveBeenCalledWith(
      "/api/jobs/reports",
      expect.objectContaining({ method: "POST", credentials: "omit" }),
    );
    const init = vi.mocked(fetch).mock.calls[0]?.[1];
    expect(JSON.parse(String(init?.body))).toEqual({
      jobId: "acv-auctions-support-abc",
      reason: "wrong-pay",
      note: "Says $18, listing says $22",
      website: "",
    });
  });

  it("keeps the form and says so when the report fails", async () => {
    vi.mocked(fetch).mockResolvedValueOnce(
      Response.json({ error: "Too many requests" }, { status: 429 }),
    );
    const user = userEvent.setup();
    render(<JobReportButton jobId="job-1" />);
    await user.click(screen.getByRole("button", { name: "Something wrong?" }));
    await user.click(screen.getByRole("radio", { name: "Not a real job" }));
    await user.click(screen.getByRole("button", { name: "Send report" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "That didn't send. Try again in a minute.",
    );
    expect(screen.getByRole("button", { name: "Send report" })).toBeEnabled();
  });

  it("hides the honeypot from people and assistive technology", async () => {
    const user = userEvent.setup();
    render(<JobReportButton jobId="job-1" />);
    await user.click(screen.getByRole("button", { name: "Something wrong?" }));
    expect(screen.queryByRole("textbox", { name: "Website" })).toBeNull();
  });
});
