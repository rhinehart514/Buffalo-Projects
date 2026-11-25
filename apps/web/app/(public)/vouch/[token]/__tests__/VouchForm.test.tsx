import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { VouchForm } from "../VouchForm";

function vouchFetch() {
  return vi.fn<typeof fetch>(async (_input, init) => {
    if (init?.method === "POST") {
      return Response.json({
        publicPageUrl: "/b/jamie",
        takeBackPath: "/vouch/take-back/s3cret",
      });
    }
    return Response.json({
      builderName: "Jamie",
      projectName: "Shelter map",
      publicPageUrl: "/b/jamie",
    });
  });
}

describe("VouchForm", () => {
  beforeEach(() => {
    global.fetch = vouchFetch();
  });

  it("submits without the optional outcome", async () => {
    const user = userEvent.setup();
    render(<VouchForm token="tok-1" />);

    const outcome = await screen.findByLabelText(
      "Why did it matter? (optional)",
    );
    expect(outcome).not.toBeRequired();

    await user.click(screen.getByRole("combobox"));
    await user.click(await screen.findByRole("option", { name: "Mentor" }));
    await user.type(
      screen.getByLabelText("What did they contribute or build?"),
      "Built the intake form at build night.",
    );
    await user.type(screen.getByLabelText("Your name"), "Alex Rivera");
    await user.click(screen.getByRole("button", { name: "Submit vouch" }));

    await waitFor(() =>
      expect(global.fetch).toHaveBeenCalledWith(
        "/api/vouch/tok-1",
        expect.objectContaining({ method: "POST" }),
      ),
    );
    const post = vi
      .mocked(global.fetch)
      .mock.calls.find(([, init]) => init?.method === "POST");
    expect(JSON.parse(String(post?.[1]?.body))).toMatchObject({
      authorName: "Alex Rivera",
      relationship: "Mentor",
      contribution: "Built the intake form at build night.",
      outcome: "",
    });
    expect(
      await screen.findByRole("link", { name: "Take it back now" }),
    ).toHaveAttribute("href", "/vouch/take-back/s3cret");
  }, 30_000);
});
