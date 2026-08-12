import { expect, test } from "@playwright/test";

test("jobs filters render and update the matching count", async ({ page }) => {
  const consoleErrors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") consoleErrors.push(message.text());
  });

  await page.goto("/jobs");
  await expect(
    page.getByRole("link", { name: "Calendar", exact: true }),
  ).toHaveAttribute("href", "/events");
  await expect(
    page.getByRole("link", { name: "Jobs", exact: true }),
  ).toHaveAttribute("aria-current", "page");
  await expect(
    page.getByRole("heading", { name: "Find work across Buffalo." }),
  ).toBeVisible();
  await expect(page.getByLabel("Sector")).toBeVisible();
  await expect(page.getByLabel("Type")).toBeVisible();
  await expect(page.getByLabel(/Showing \d+ of \d+ openings/)).toBeVisible();

  await page.getByLabel("Sector").click();
  await expect(
    page.getByRole("option", { name: /All sectors · \d+/ }),
  ).toBeVisible();
  await page.keyboard.press("Escape");

  const initialCount = await page
    .getByLabel(/openings available/)
    .getAttribute("aria-label");
  await page.getByLabel("Search openings").fill("technology");
  await expect(
    page.getByText("Matching openings", { exact: true }).first(),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Clear filters" }).first(),
  ).toBeVisible();
  await expect(page.getByLabel(/openings match/)).not.toHaveAttribute(
    "aria-label",
    initialCount ?? "",
  );
  await expect(
    page.getByRole("link", { name: "Request the private hiring MCP beta" }),
  ).toHaveAttribute("href", "/jobs/hiring-beta");

  expect(await page.locator("[data-nextjs-dialog]").count()).toBe(0);
  expect(consoleErrors).toEqual([]);
});
