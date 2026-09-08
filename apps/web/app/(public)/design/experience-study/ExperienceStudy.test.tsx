import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";

import { DiscoveryStudy } from "./DiscoveryStudy";
import { PublishingStudy } from "./PublishingStudy";
import { WorkStudy } from "./WorkStudy";
import { directions } from "./study";

beforeEach(() => localStorage.clear());

it("keeps an active shared summary stable while its private draft changes", async () => {
  const user = userEvent.setup();
  render(<WorkStudy direction="records" condition="normal" />);
  await user.click(screen.getByRole("button", { name: "Preview summary" }));
  await user.click(
    screen.getByRole("button", { name: "Create example share link" }),
  );
  fireEvent.change(screen.getByRole("textbox", { name: "Shareable summary" }), {
    target: { value: "Unreviewed new wording" },
  });
  expect(
    screen.getByText(
      "A repairable enclosure for a neighborhood temperature sensor.",
    ),
  ).toBeVisible();
  expect(
    screen.getByRole("button", { name: "Withdraw example link" }),
  ).toBeVisible();
  await user.click(
    screen.getByRole("button", { name: "Withdraw example link" }),
  );
  expect(
    screen.getByText("Unreviewed new wording", { selector: "p" }),
  ).toBeVisible();
});

describe.each(directions)("$name", ({ id }) => {
  it("retains a private draft after failure, restores a saved version, and excludes private notes from sharing", async () => {
    const user = userEvent.setup();
    const view = render(<WorkStudy direction={id} condition="offline" />);
    if (id === "guided") {
      await user.click(screen.getByRole("button", { name: "Continue" }));
    }
    fireEvent.change(
      screen.getByRole("textbox", { name: "Private working note" }),
      { target: { value: "Private material constraint" } },
    );
    await user.click(
      screen.getByRole("button", { name: "Save private example" }),
    );
    expect(screen.getByText(/Not saved. Your draft/)).toBeVisible();
    expect(
      screen.getByRole("textbox", { name: "Private working note" }),
    ).toHaveValue("Private material constraint");
    view.rerender(<WorkStudy direction={id} condition="normal" />);
    await user.click(
      screen.getByRole("button", { name: "Save private example" }),
    );
    if (id === "guided") {
      await user.click(screen.getByRole("button", { name: "Continue" }));
    }
    await user.click(screen.getByRole("button", { name: "Preview summary" }));
    const share = screen.getByRole("heading", {
      name: "Only this summary can be shared",
    }).parentElement;
    if (!share) {
      throw new Error("Share summary requires its own section");
    }
    expect(
      within(share).queryByText("Private material constraint"),
    ).not.toBeInTheDocument();
    await user.click(
      screen.getByRole("button", { name: "Create example share link" }),
    );
    await user.click(
      screen.getByRole("button", { name: "Withdraw example link" }),
    );
    expect(
      screen.getByRole("button", { name: "Preview summary" }),
    ).toBeVisible();
    view.unmount();
    render(<WorkStudy direction={id} condition="normal" />);
    if (id === "guided") {
      await user.click(screen.getByRole("button", { name: "Continue" }));
    }
    expect(
      screen.getByRole("textbox", { name: "Private working note" }),
    ).toHaveValue("Private material constraint");
  });

  it("requires preview, rejects restricted publication, and preserves the draft on withdrawal", async () => {
    const user = userEvent.setup();
    const view = render(
      <PublishingStudy direction={id} condition="restricted" />,
    );
    fireEvent.change(
      screen.getByRole("textbox", { name: "Access instructions" }),
      { target: { value: "Orientation before access." } },
    );
    expect(
      screen.queryByRole("button", { name: "Publish this example" }),
    ).not.toBeInTheDocument();
    await user.click(
      screen.getByRole("button", {
        name: id === "guided" ? "Continue to review" : "Preview public version",
      }),
    );
    await user.click(
      screen.getByRole("button", { name: "Publish this example" }),
    );
    expect(screen.getByText(/grant cannot publish/)).toBeVisible();
    view.rerender(<PublishingStudy direction={id} condition="normal" />);
    await user.click(
      screen.getByRole("button", { name: "Publish this example" }),
    );
    await user.click(
      screen.getByRole("button", { name: "Withdraw example publication" }),
    );
    expect(
      screen.getByText(/Example withdrawn. Your draft remains/),
    ).toBeVisible();
    if (id === "guided") {
      await user.click(screen.getByRole("button", { name: "Back to editing" }));
    }
    expect(
      screen.getByRole("textbox", { name: "Access instructions" }),
    ).toHaveValue("Orientation before access.");
  });

  it("does not turn a planning reference into an available visit", async () => {
    const user = userEvent.setup();
    render(<DiscoveryStudy direction={id} condition="normal" />);
    if (id === "guided") {
      await user.click(screen.getByRole("button", { name: "Continue" }));
    }
    await user.click(screen.getByRole("button", { name: /469 Franklin/ }));
    expect(
      screen.getByText(/No active Space or confirmed visit/),
    ).toBeVisible();
    expect(
      screen.queryByRole("link", { name: /Check access with The Foundry/ }),
    ).not.toBeInTheDocument();
  });
});

it("invalidates a preview after a conflicting revision is reconciled", async () => {
  const user = userEvent.setup();
  render(<PublishingStudy direction="records" condition="normal" />);
  await user.click(
    screen.getByRole("button", { name: "Preview public version" }),
  );
  await user.click(
    screen.getByRole("button", { name: "Simulate conflicting edit" }),
  );
  await user.click(
    screen.getByRole("button", { name: "Publish this example" }),
  );
  expect(screen.getByText(/A newer operator revision exists/)).toBeVisible();
  await user.click(
    screen.getByRole("button", { name: "Include closure in my draft" }),
  );
  expect(
    screen.queryByRole("button", { name: "Publish this example" }),
  ).not.toBeInTheDocument();
  expect(
    screen.getByRole("textbox", { name: "Access instructions" }),
  ).toHaveValue(
    "Closed on Mondays. Request a visit with the operator. Orientation is required before using equipment.",
  );
});
