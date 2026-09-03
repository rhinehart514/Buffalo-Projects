import { expect, test } from "@playwright/test";
import { z } from "zod";

const cohortInterestSubmissionSchema = z
  .object({ exploration: z.string().optional() })
  .passthrough();

test.describe("Buffalo Projects public journey", () => {
  test.setTimeout(60_000);

  test.beforeEach(async ({ page }) => {
    await page.goto("/open-cohort", {
      waitUntil: "domcontentloaded",
      timeout: 45_000,
    });
    await page.waitForLoadState("load");
  });

  test("connects the Buffalo Projects mission to one truthful interest path", async ({
    page,
  }) => {
    await expect(
      page.getByRole("heading", {
        level: 1,
        name: "A free working room in Buffalo.",
      }),
    ).toBeVisible();
    await expect(
      page.getByText("469 Franklin Makerspace", { exact: false }).first(),
    ).toBeVisible();
    await expect(
      page.getByText(
        /Draft Space record awaiting operator confirmation\. Independently operated/,
      ),
    ).toBeVisible();
    await expect(
      page.getByText("Beginners are welcome.", { exact: false }).first(),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", {
        level: 2,
        name: "Bring real work. Work beside others. Make progress.",
      }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", {
        level: 2,
        name: "Questions before you register.",
      }),
    ).toBeVisible();
    await expect(page.getByText("Is the room scheduled yet?")).toBeVisible();
    expect(
      await page.locator('script[type="application/ld+json"]').textContent(),
    ).toContain("FAQPage");
    await expect(page.locator("#interest")).toBeVisible();
    await expect(
      page.getByRole("textbox", { name: "Email", exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Email me a confirmation link" }),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Explore the Buffalo map" }),
    ).toHaveAttribute("href", "/");
    await expect(page.getByRole("link", { name: /apply/i })).toHaveCount(0);
  });

  test("keeps a Map query in the Map instead of turning it into a Cohort promise", async ({
    page,
  }) => {
    await page.goto("/?q=prototype%20a%20neighborhood%20tool", {
      waitUntil: "domcontentloaded",
      timeout: 45_000,
    });

    await expect(
      page.getByRole("searchbox", {
        name: "Search the Buffalo map",
      }),
    ).toHaveValue("prototype a neighborhood tool");
    const handoff = page.getByRole("link", {
      name: "Bring real work to the free working room",
    });
    await expect(handoff).toHaveAttribute("href", "/open-cohort");
  });

  test("keeps carried Map context editable and unsaved until explicit approval", async ({
    page,
  }) => {
    const submissions: z.infer<typeof cohortInterestSubmissionSchema>[] = [];
    await page.route("**/api/cohort-interest/map", async (route) => {
      const submission = cohortInterestSubmissionSchema.safeParse(
        route.request().postDataJSON(),
      );
      expect(submission.success).toBe(true);
      if (submission.success) submissions.push(submission.data);
      await route.fulfill({
        status: 200,
        contentType: "application/json",
        body: "{}",
      });
    });
    await page.goto(
      "/open-cohort?from=map&q=prototype%20a%20neighborhood%20tool#interest",
      {
        waitUntil: "load",
        timeout: 45_000,
      },
    );

    await page
      .getByRole("textbox", { name: "Email", exact: true })
      .fill("map@example.com");
    await page
      .getByRole("checkbox", {
        name: /Email me about the planned working room/,
      })
      .check();
    await page
      .getByRole("button", { name: "Email me a confirmation link" })
      .click();

    await expect(
      page.getByRole("heading", { name: "Check your email." }),
    ).toBeVisible();
    expect(submissions).toHaveLength(1);
    expect(submissions[0]).not.toHaveProperty("exploration");

    const exploration = page.getByRole("textbox", {
      name: "What would you like to learn or build?",
    });
    await expect(exploration).toHaveValue("prototype a neighborhood tool");
    await exploration.fill("test a neighborhood resource finder");
    await page.getByRole("button", { name: "Save planning details" }).click();

    await expect(
      page.getByRole("heading", { name: "Planning details saved." }),
    ).toBeVisible();
    expect(submissions).toHaveLength(2);
    expect(submissions[1]).toMatchObject({
      exploration: "test a neighborhood resource finder",
    });
  });

  test("serves current machine-readable discovery and social metadata", async ({
    page,
  }) => {
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      "href",
      "https://buffaloprojects.com/open-cohort",
    );
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute(
      "content",
      "https://buffaloprojects.com/og-image.png",
    );

    const llmsResponse = await page.request.get("/llms.txt");
    expect(llmsResponse.ok()).toBe(true);
    const llmsBody = await llmsResponse.text();
    expect(llmsBody).toContain("https://buffaloprojects.com/open-cohort");
    expect(llmsBody).toMatch(/no cohort is active/i);
    expect(llmsBody).not.toMatch(/12 people|twice monthly|5–8 PM/i);
    expect(llmsBody).not.toContain("hiring beta");

    const publicFactsResponse = await page.request.get(
      "/.well-known/buffalo.json",
    );
    expect(publicFactsResponse.ok()).toBe(true);
    const publicFacts = (await publicFactsResponse.json()) as {
      current_actions?: { register_interest?: string };
    };
    expect(publicFacts.current_actions?.register_interest).toBe(
      "https://buffaloprojects.com/open-cohort#interest",
    );
  });

  test("does not restore record-first acquisition", async ({ page }) => {
    await expect(page.getByText("Start my record")).toHaveCount(0);
    await expect(page.getByText("Agent-readable")).toHaveCount(0);
    await expect(
      page.getByText("It writes itself from your tools."),
    ).toHaveCount(0);
  });

  test("has no horizontal overflow or page errors", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.reload({ waitUntil: "domcontentloaded" });
    const dimensions = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    }));
    expect(dimensions.scrollWidth).toBeLessThanOrEqual(
      dimensions.clientWidth + 1,
    );
    expect(errors).toEqual([]);
  });

  test("uses the shared motion grammar for actions and disclosures", async ({
    page,
  }) => {
    const action = page.getByRole("link", {
      name: "Register interest",
    });
    const transition = await action.evaluate((element) => {
      const style = getComputedStyle(element);
      return {
        duration: style.transitionDuration,
        timing: style.transitionTimingFunction,
      };
    });
    expect(transition.duration).toContain("0.15s");
    expect(transition.timing).toContain("cubic-bezier(0, 0, 0.58, 1)");

    const disclosure = page.locator("details").filter({
      hasText: "What is the working room?",
    });
    await disclosure.locator("summary").click();
    await expect(
      page.getByText("It is not a course, accelerator", { exact: false }),
    ).toBeVisible();
  });
});

test.describe("In-person Open Cohort entry on mobile", () => {
  test.setTimeout(60_000);
  test.use({ viewport: { width: 390, height: 844 } });

  test("keeps the interest action reachable without overflow", async ({
    page,
  }) => {
    await page.goto("/open-cohort", {
      waitUntil: "domcontentloaded",
      timeout: 45_000,
    });
    const primaryAction = page
      .getByRole("link", { name: "Register interest" })
      .first();
    await expect(primaryAction).toBeVisible();
    await primaryAction.click();
    await expect(page.locator("#interest")).toBeInViewport();
    await expect(
      page.getByRole("button", { name: "Email me a confirmation link" }),
    ).toBeVisible();
    const dimensions = await page.evaluate(() => ({
      scrollWidth: document.documentElement.scrollWidth,
      clientWidth: document.documentElement.clientWidth,
    }));
    expect(dimensions.scrollWidth).toBeLessThanOrEqual(
      dimensions.clientWidth + 1,
    );
  });
});
