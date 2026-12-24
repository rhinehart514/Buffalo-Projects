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

  test("the Buffalo jobs guide is the crawlable collection hub", async ({
    page,
  }) => {
    await page.goto("/guides/buffalo-jobs", {
      waitUntil: "domcontentloaded",
    });

    await expect(
      page.getByRole("heading", { name: "By employer" }),
    ).toBeVisible();
    await expect(page.getByRole("heading", { name: "By place" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "By field" })).toBeVisible();
    await expect(page.getByRole("link", { name: /^Moog/ })).toHaveAttribute(
      "href",
      "/jobs/employer/moog",
    );
    await expect(
      page.getByRole("link", { name: "Manufacturing", exact: true }),
    ).toHaveAttribute("href", "/jobs/sector/manufacturing");
    await expect(page.getByText(/free ledger/i)).toHaveCount(0);
  });

  test("a thin employer collection remains useful but is not indexed", async ({
    page,
  }) => {
    const thin = publishedJobCollections("employer").find(
      (collection) => !collection.indexed,
    );
    expect(
      thin,
      "the published snapshot should have at least one employer below the indexing floor",
    ).toBeDefined();

    await page.goto(employerJobsPath(thin!.slug), {
      waitUntil: "domcontentloaded",
    });

    await expect(page.getByRole("heading", { level: 1 })).toContainText(
      thin!.label,
    );
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
      "content",
      /noindex/,
    );
  });
});
