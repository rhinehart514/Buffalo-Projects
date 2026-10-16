import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { OrganizationInbox } from "./OrganizationInbox";

describe("OrganizationInbox", () => {
  it("shows the organization's address, how to use it, and copies it", async () => {
    const user = userEvent.setup();
    const writeText = vi
      .spyOn(navigator.clipboard, "writeText")
      .mockResolvedValue(undefined);
    render(<OrganizationInbox slug="lakeside-makers" />);

    expect(
      screen.getByText("lakeside-makers@in.buffaloprojects.com"),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "Add this address to your newsletter list. Your public events land on Buffalo Projects, credited to you, after a quick review.",
      ),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Copy address" }));
    expect(writeText).toHaveBeenCalledWith(
      "lakeside-makers@in.buffaloprojects.com",
    );
    expect(screen.getByRole("status")).toHaveTextContent("Address copied.");
  });
});
