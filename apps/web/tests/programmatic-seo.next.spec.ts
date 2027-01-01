import { expect, test } from "@playwright/test";
import { z } from "zod";

import { publishedJobCollections } from "./support/publishedJobCollections";
import { employerJobsPath } from "@/lib/pagePaths";

const structuredDataSchema = z.object({
  "@graph": z.array(z.object({ "@type": z.string() })),
});

test.describe("Buffalo jobs programmatic search pages", () => {
  test("a substantive field page carries unique facts, schema, and related routes", async ({
    page,
  }) => {
    await page.goto("/jobs/sector/manufacturing", {
      waitUntil: "domcontentloaded",
    });

    await expect(
      page.getByRole("heading", {
        level: 1,
        name: "Manufacturing jobs in Buffalo and WNY",
      }),
    ).toBeVisible();
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
      "content",
      /index/,
    );
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      "href",
      "https://buffaloprojects.com/jobs/sector/manufacturing",
    );
    await expect(
      page.getByText(/\d+ current openings? · \d+ employers?/).first(),
    ).toBeVisible();
    await expect(
      page.getByRole("navigation", { name: "Employers hiring" }),
    ).toBeVisible();

    const structuredDataScripts = await page
      .locator('script[type="application/ld+json"]')
      .allTextContents();
    const schemaTypes = structuredDataScripts.flatMap((script) => {
      const result = structuredDataSchema.safeParse(JSON.parse(script));
      return result.success
        ? result.data["@graph"].map((entry) => entry["@type"])
        : [];
    });
    expect(schemaTypes).toEqual(
      expect.arrayContaining(["BreadcrumbList", "ItemList"]),
    );
  });

  test("an employer's jobs address leads to that employer's one page", async ({
    page,
  }) => {
    const [employer] = publishedJobCollections("employer");
    await page.goto(employerJobsPath(employer!.slug), {
      waitUntil: "domcontentloaded",
    });

    await expect(page.getByRole("heading", { level: 1 })).toContainText(
      employer!.label,
    );
    await expect(page.getByText(`Is ${employer!.label} hiring?`)).toBeVisible();
  });
});
