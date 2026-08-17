import { expect, test } from "@playwright/test";

test.describe("Buffalo Projects UI foundation", () => {
  test("/design renders the approved pill-and-glass system", async ({
    page,
  }) => {
    await page.goto("/design", { waitUntil: "networkidle" });

    const foundation = page.locator('[data-ui-foundation="pill-glass"]');
    await expect(foundation).toBeVisible();
    await expect(
      page.locator('[data-slot="input-group"]').first(),
    ).toBeVisible();
    await expect(
      page.locator('[data-slot="input-group-control"]').first(),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", {
        level: 1,
        name: "Pill controls. Glass layers. Work in motion.",
      }),
    ).toBeVisible();

    for (const section of [
      "Foundation",
      "References",
      "Controls",
      "Workspace",
      "States",
      "Inventory",
    ]) {
      await expect(
        page.getByRole("link", { name: section, exact: true }),
      ).toBeVisible();
    }

    await expect(
      page.getByText("Mobbin · GitBook", { exact: true }),
    ).toBeVisible();
    await expect(
      page.getByText("shadcn · Input Group", { exact: true }),
    ).toBeVisible();

    const pillControls = page.locator("[data-pill-control]:visible");
    expect(await pillControls.count()).toBeGreaterThan(5);

    for (const control of await pillControls.all()) {
      const geometry = await control.evaluate((element) => {
        const style = getComputedStyle(element);
        return {
          radius: Number.parseFloat(style.borderTopLeftRadius),
          height: element.getBoundingClientRect().height,
        };
      });
      expect(geometry.radius).toBeGreaterThanOrEqual(geometry.height / 2 - 1);
    }
  });

  test("/design keeps the foundation usable at a narrow width", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/design", { waitUntil: "networkidle" });

    await expect(
      page.getByRole("button", { name: "Open navigation" }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Open navigation" }).click();
    await expect(
      page.getByRole("link", { name: "Workspace", exact: true }),
    ).toBeVisible();

    const layout = await page.evaluate(() => ({
      clientWidth: document.documentElement.clientWidth,
      scrollWidth: document.documentElement.scrollWidth,
    }));
    expect(layout.scrollWidth).toBeLessThanOrEqual(layout.clientWidth);

    await page.getByRole("link", { name: "Workspace", exact: true }).click();
    await page.getByRole("button", { name: "Result", exact: true }).click();
    await expect(page.locator('[data-workspace-view="result"]')).toBeVisible();
  });
});
