import { expect, test } from "@playwright/test";
import { getViolations, injectAxe } from "axe-playwright";

const directions = ["ledger", "canvas", "ribbon"] as const;

test.describe("Design Directions laboratory", () => {
  test("preserves one Jobs session while directions change", async ({
    page,
  }) => {
    await page.goto(
      "/design?direction=ledger&journey=jobs&state=source-unknown",
      { waitUntil: "networkidle" },
    );

    await expect(
      page.getByRole("heading", { name: "Civic Ledger" }),
    ).toBeVisible();
    await expect(page.getByText("Source status unknown").first()).toBeVisible();
    await expect(
      page.getByText("Refresh failed August 14").first(),
    ).toBeVisible();

    await page.getByRole("button", { name: "Why shown" }).first().focus();
    await page.keyboard.press("Enter");
    await expect(page.getByText("Confirmed facts").first()).toBeVisible();

    await page.getByRole("button", { name: "Keep privately" }).first().focus();
    await page.keyboard.press("Enter");
    await expect(
      page.getByRole("button", { name: "Saved privately" }).first(),
    ).toBeVisible();

    await page.getByRole("button", { name: "Workshop Canvas" }).click();
    await expect(page).toHaveURL(/direction=canvas/);
    await expect(
      page.getByRole("heading", { name: "Workshop Canvas" }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Saved privately" }),
    ).toBeVisible();
  });

  test("completes accountless Open Cohort interest with the keyboard", async ({
    page,
  }) => {
    await page.goto("/design?direction=ribbon&journey=cohort&state=ready", {
      waitUntil: "networkidle",
    });

    await page
      .getByRole("textbox", { name: "Email" })
      .fill("local@example.com");
    await page
      .getByRole("checkbox", { name: /email me when dates are ready/i })
      .focus();
    await page.keyboard.press("Space");
    await page.getByRole("button", { name: "Register interest" }).focus();
    await page.keyboard.press("Enter");

    await expect(page.getByRole("status")).toContainText("Interest saved");
    await expect(page).toHaveURL(/state=success/);
    await expect(page.getByText(/no account was created/i)).toBeVisible();
    await expect(
      page.locator('li[data-active="true"]', { hasText: "Saved" }),
    ).toBeVisible();
    await page.getByLabel("State").selectOption("unavailable");
    await expect(
      page.getByText(/interest registration.*unavailable/i).first(),
    ).toBeVisible();
    await expect(page.getByRole("textbox", { name: "Email" })).toHaveCount(0);
  });

  test("active and selected cohort specimens complete into success", async ({
    page,
  }) => {
    for (const state of ["active", "selected"] as const) {
      await page.goto(
        `/design?direction=ledger&journey=cohort&state=${state}`,
        { waitUntil: "networkidle" },
      );
      await page
        .getByRole("textbox", { name: "Email" })
        .fill(`${state}@example.com`);
      if (state === "active") {
        await page
          .getByRole("checkbox", { name: /email me when dates are ready/i })
          .check();
      }
      await page.getByRole("button", { name: "Register interest" }).click();
      await expect(page).toHaveURL(/state=success/);
      await expect(page.getByRole("status")).toContainText("Interest saved");
    }
  });

  test("tends a Project through status, Update, and editable next step", async ({
    page,
  }) => {
    await page.goto("/design?direction=canvas&journey=workspace&state=ready", {
      waitUntil: "networkidle",
    });

    await page.getByRole("button", { name: "Paused" }).focus();
    await page.keyboard.press("Space");
    await page
      .getByRole("textbox", { name: "What changed?" })
      .fill("Mapped the first public Jobs source.");
    await page.getByRole("button", { name: "Add Update" }).focus();
    await page.keyboard.press("Enter");
    await page
      .getByRole("textbox", { name: "Next step" })
      .fill("Invite two builders to test the source trail.");
    await page.getByRole("button", { name: "Save next step" }).focus();
    await page.keyboard.press("Enter");

    await expect(page.getByRole("status")).toContainText("Next step saved");
    await page.getByRole("button", { name: "Civic Ledger" }).focus();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("button", { name: "Paused" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expect(
      page.getByText("Mapped the first public Jobs source."),
    ).toBeVisible();
    await expect(page.getByRole("textbox", { name: "Next step" })).toHaveValue(
      "Invite two builders to test the source trail.",
    );
  });

  for (const direction of directions) {
    test(`${direction} remains usable at a narrow width`, async ({ page }) => {
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto(
        `/design?direction=${direction}&journey=jobs&state=ready`,
        { waitUntil: "networkidle" },
      );
      await expect(page.getByText(/Prototype fixture/).first()).toBeVisible();
      const width = await page.evaluate(() => ({
        scroll: document.documentElement.scrollWidth,
        client: document.documentElement.clientWidth,
      }));
      expect(width.scroll).toBe(width.client);
    });
  }

  test("completes cohort and workspace in every direction at a narrow width", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    for (const direction of directions) {
      await page.goto(
        `/design?direction=${direction}&journey=cohort&state=ready`,
        { waitUntil: "networkidle" },
      );
      await page
        .getByRole("textbox", { name: "Email" })
        .fill(`${direction}@example.com`);
      await page
        .getByRole("checkbox", { name: /email me when dates are ready/i })
        .check();
      await page.getByRole("button", { name: "Register interest" }).click();
      await expect(page.getByRole("status")).toContainText("Interest saved");
      await page.getByRole("button", { name: "Builder Workspace" }).click();
      await page
        .getByRole("textbox", { name: "Next step" })
        .fill(`Test ${direction} on a phone.`);
      await page.getByRole("button", { name: "Save next step" }).click();
      await expect(
        page.getByText("Next step saved", { exact: true }),
      ).toBeVisible();
    }
  });

  test("cohort and workspace states are truthful in every direction", async ({
    page,
  }) => {
    for (const direction of directions) {
      await page.goto(
        `/design?direction=${direction}&journey=cohort&state=unavailable`,
        { waitUntil: "networkidle" },
      );
      await expect(
        page.getByText(/interest registration.*unavailable/i).first(),
      ).toBeVisible();
      await expect(page.getByRole("textbox", { name: "Email" })).toHaveCount(0);
      await page.goto(
        `/design?direction=${direction}&journey=cohort&state=empty`,
        { waitUntil: "networkidle" },
      );
      await expect(
        page
          .getByText(/no dates are announced and no cohort is active/i)
          .first(),
      ).toBeVisible();

      await page.goto(
        `/design?direction=${direction}&journey=workspace&state=unavailable`,
        { waitUntil: "networkidle" },
      );
      await expect(
        page.getByText("This Project cannot be edited right now.").first(),
      ).toBeVisible();
      await expect(
        page.getByRole("textbox", { name: "What changed?" }),
      ).toHaveCount(0);
      await page.goto(
        `/design?direction=${direction}&journey=workspace&state=empty`,
        { waitUntil: "networkidle" },
      );
      await expect(page.getByText(/No Updates yet/).first()).toBeVisible();
      await expect(
        page.getByText("Collected the first source-backed Jobs requirements."),
      ).toHaveCount(0);
      await page
        .getByRole("textbox", { name: "What changed?" })
        .fill("Created the first visible Update.");
      await page.getByRole("button", { name: "Add Update" }).click();
      await expect(
        page.getByText("Created the first visible Update."),
      ).toBeVisible();
      await page.goto(
        `/design?direction=${direction}&journey=workspace&state=error`,
        { waitUntil: "networkidle" },
      );
      await expect(
        page.getByRole("textbox", { name: "What changed?" }),
      ).toHaveAttribute("aria-invalid", "true");
      await page.goto(
        `/design?direction=${direction}&journey=workspace&state=success`,
        { waitUntil: "networkidle" },
      );
      await expect(page.getByRole("status")).toContainText(
        "Project changes saved",
      );
    }
  });

  test("direct URL states advance the Cobalt Ribbon accessibly", async ({
    page,
  }) => {
    for (const [journey, state, step] of [
      ["jobs", "disclosure-open", "Inspect"],
      ["cohort", "success", "Saved"],
      ["workspace", "success", "Next"],
    ] as const) {
      await page.goto(
        `/design?direction=ribbon&journey=${journey}&state=${state}`,
        { waitUntil: "networkidle" },
      );
      await expect(page.locator('li[aria-current="step"]')).toHaveText(step);
    }
  });

  test("states are URL-addressable and behaviorally coherent", async ({
    page,
  }) => {
    await page.goto("/design?direction=ledger&journey=jobs&state=ready", {
      waitUntil: "networkidle",
    });
    const state = page.getByLabel("State");

    for (const value of [
      "loading",
      "empty",
      "active",
      "disabled",
      "error",
      "success",
      "saved",
      "source-unknown",
      "disclosure-open",
      "unavailable",
    ]) {
      await state.selectOption(value);
      await expect(page).toHaveURL(new RegExp(`state=${value}`));
    }

    await state.selectOption("source-unknown");
    await expect(
      page.getByText("Refresh failed August 14").first(),
    ).toBeVisible();
    await expect(page.getByText("Checked August 14")).toHaveCount(0);
    await state.selectOption("disabled");
    await expect(
      page.getByRole("button", { name: "Keep privately" }).first(),
    ).toBeDisabled();
    await state.selectOption("disclosure-open");
    await expect(page.getByText("Confirmed facts").first()).toBeVisible();

    await page.goto("/design?direction=ledger&journey=cohort&state=active", {
      waitUntil: "networkidle",
    });
    await expect(page.locator('form[data-emphasized="true"]')).toBeVisible();
    await page.getByLabel("State").selectOption("selected");
    await expect(
      page.getByRole("checkbox", { name: /email me when dates are ready/i }),
    ).toBeChecked();
  });

  test("principal journeys have no serious accessibility violations", async ({
    page,
  }) => {
    for (const [direction, journey] of [
      ["ledger", "jobs"],
      ["canvas", "workspace"],
      ["ribbon", "cohort"],
    ] as const) {
      await page.goto(
        `/design?direction=${direction}&journey=${journey}&state=ready`,
        { waitUntil: "networkidle" },
      );
      await injectAxe(page);
      const violations = await getViolations(page, undefined, {
        runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"],
      });
      expect(
        violations.filter(
          (violation) =>
            violation.impact === "serious" || violation.impact === "critical",
        ),
      ).toEqual([]);
    }
  });

  test("remains operable with reduced motion", async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/design?direction=ribbon&journey=cohort&state=ready", {
      waitUntil: "networkidle",
    });
    const duration = await page
      .getByRole("button", { name: "Register interest" })
      .evaluate((node) => getComputedStyle(node).transitionDuration);
    expect(
      Math.max(...duration.split(",").map((value) => parseFloat(value))),
    ).toBeLessThanOrEqual(0.00001);
    await page
      .getByRole("textbox", { name: "Email" })
      .fill("motion@example.com");
    await page.getByRole("checkbox", { name: /email me/i }).check();
    await page.getByRole("button", { name: "Register interest" }).click();
    await expect(page.getByRole("status")).toContainText("Interest saved");
  });

  test("keeps a journey operable at 200 percent zoom", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/design?direction=canvas&journey=workspace&state=ready", {
      waitUntil: "networkidle",
    });
    await page.evaluate(() => {
      document.documentElement.style.zoom = "2";
    });
    await page.getByRole("button", { name: "Paused" }).focus();
    await page.keyboard.press("Space");
    await page
      .getByRole("textbox", { name: "What changed?" })
      .fill("Verified the zoomed work surface.");
    await page.getByRole("button", { name: "Add Update" }).focus();
    await page.keyboard.press("Enter");
    await page
      .getByRole("textbox", { name: "Next step" })
      .fill("Verify at zoom.");
    await page.getByRole("button", { name: "Save next step" }).focus();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("status")).toContainText("Next step saved");
    await page.getByRole("button", { name: "Civic Ledger" }).focus();
    await page.keyboard.press("Enter");
    await expect(
      page.getByRole("heading", { name: "Civic Ledger" }),
    ).toBeVisible();
    await page.evaluate(() => {
      document.documentElement.style.zoom = "1";
    });
    await page.setViewportSize({ width: 640, height: 800 });
    const width = await page.evaluate(() => ({
      scroll: document.documentElement.scrollWidth,
      client: document.documentElement.clientWidth,
    }));
    expect(width.scroll).toBe(width.client);
  });
});
