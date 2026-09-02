import { expect, test, type Page } from "@playwright/test";

async function openWorkbench(page: Page) {
  await page.goto("/design", { waitUntil: "domcontentloaded" });
  // The heading is server-rendered; wait for hydration before exercising the
  // controlled Base UI tabs, toggles, and sheet.
  await page.waitForLoadState("load");
  await expect(
    page.getByRole("heading", {
      level: 1,
      name: "Run the journeys that define the system.",
    }),
  ).toBeVisible();
}

test.describe("Buffalo Projects system workbench", () => {
  test("opens with an operable specimen instead of a marketing hero", async ({
    page,
  }) => {
    await openWorkbench(page);

    await expect(
      page.locator('[data-ui-foundation="buffalo-workbench"]'),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Find, inspect, act, and return." }),
    ).toBeVisible();
    await expect(page.getByText("Live behavior contract")).toBeVisible();
    await expect(
      page.getByRole("heading", {
        name: "Pill controls. Glass layers. Work in motion.",
      }),
    ).toHaveCount(0);

    await page.getByRole("tab", { name: "Tokens" }).click();
    await expect(page.getByText("--bp-signal-active")).toBeVisible();
    await expect(page.getByRole("tab", { name: "Components" })).toHaveCount(0);
    await expect(page.getByRole("tab", { name: "Patterns" })).toBeVisible();
    await page.getByRole("tab", { name: "Composition" }).click();
    await expect(page.getByText("6 stable primitives")).toBeVisible();
  });

  test("authored product patterns change composition instead of showing an atomic gallery", async ({
    page,
  }) => {
    await openWorkbench(page);
    await page.getByRole("tab", { name: "Patterns" }).click();

    await expect(
      page.getByRole("heading", {
        name: "Complete interactions, shaped by the work.",
      }),
    ).toBeVisible();
    await expect(
      page.getByText("Context7-informed · Buffalo-authored"),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Return to the work that is yours." }),
    ).toBeVisible();

    await page.getByRole("button", { name: /Discovery \+ inspection/ }).click();
    await expect(page.getByLabel("Published results")).toBeVisible();
    await expect(page.getByText("Selected result")).toBeVisible();

    await page.getByRole("button", { name: /Evidence \+ action/ }).click();
    await expect(page.getByText("Attached evidence")).toBeVisible();
    await expect(
      page.getByText("No application has been submitted."),
    ).toBeVisible();

    await page.getByRole("button", { name: /Boundary \+ recovery/ }).click();
    await expect(
      page.getByRole("heading", { name: "This Project is private." }),
    ).toBeVisible();
    await expect(page.getByText("Offer one safe recovery")).toBeVisible();
  });

  test("authored product patterns retain their topology in a narrow allocation", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await openWorkbench(page);
    await page.getByRole("tab", { name: "Patterns" }).click();
    await page.getByRole("button", { name: "Mobile preview" }).click();

    const specimen = page.locator("[data-composed-patterns]");
    const email = page.getByRole("textbox", { name: "Email" });
    const action = page.getByRole("button", { name: "Continue to Your work" });
    await expect(specimen).toBeVisible();
    await expect(email).toBeVisible();
    await expect(action).toBeVisible();

    const [specimenBox, emailBox, actionBox] = await Promise.all([
      specimen.boundingBox(),
      email.boundingBox(),
      action.boundingBox(),
    ]);
    expect(emailBox?.width).toBeLessThanOrEqual(specimenBox?.width ?? 0);
    expect(actionBox?.width).toBe(emailBox?.width);

    const dimensions = await page.evaluate(() => ({
      clientWidth: document.documentElement.clientWidth,
      scrollWidth: document.documentElement.scrollWidth,
    }));
    expect(dimensions.scrollWidth).toBeLessThanOrEqual(dimensions.clientWidth);
  });

  test("editorial foundation gives one useful object disproportionate space", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1600, height: 900 });
    await openWorkbench(page);
    await page.getByRole("tab", { name: "Composition" }).click();

    const specimen = page.locator("[data-editorial-specimen]");
    const layout = specimen.locator("[data-editorial-layout]");
    const statement = specimen.locator("[data-editorial-statement]");
    const object = specimen.locator("[data-editorial-object]");

    await expect(specimen).toHaveAttribute("data-topology", "editorial");
    await expect(statement).toHaveCount(1);
    await expect(object).toHaveCount(1);
    expect((await statement.boundingBox())?.width).toBeGreaterThan(
      (await object.boundingBox())?.width ?? Number.POSITIVE_INFINITY,
    );
    expect(
      await layout.evaluate(
        (node) => getComputedStyle(node).gridTemplateColumns,
      ),
    ).not.toBe("none");

    const evidenceTrigger = specimen.locator(
      '[aria-controls="editorial-evidence"]',
    );
    await expect(evidenceTrigger).toHaveAttribute("aria-expanded", "false");
    await evidenceTrigger.click();
    await expect(evidenceTrigger).toHaveAttribute("aria-expanded", "true");
    await expect(specimen.locator("[data-editorial-evidence]")).toContainText(
      "Source, freshness, uncertainty, and outside authority",
    );
  });

  test("editorial foundation changes topology inside a narrow allocation", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await openWorkbench(page);
    await page.getByRole("tab", { name: "Composition" }).click();

    const specimen = page.locator("[data-editorial-specimen]");
    const statement = specimen.locator("[data-editorial-statement]");
    const object = specimen.locator("[data-editorial-object]");
    const tracks = await specimen
      .locator("[data-editorial-layout]")
      .evaluate((node) => getComputedStyle(node).gridTemplateColumns);
    const statementBox = await statement.boundingBox();
    const objectBox = await object.boundingBox();

    expect(tracks.trim().split(/\s+/)).toHaveLength(1);
    expect(statementBox?.y ?? Number.POSITIVE_INFINITY).toBeLessThan(
      objectBox?.y ?? Number.NEGATIVE_INFINITY,
    );
    const dimensions = await page.evaluate(() => ({
      clientWidth: document.documentElement.clientWidth,
      scrollWidth: document.documentElement.scrollWidth,
    }));
    expect(dimensions.scrollWidth).toBeLessThanOrEqual(dimensions.clientWidth);
  });

  test("states expose honest status and recovery", async ({ page }) => {
    await openWorkbench(page);

    await page.getByRole("button", { name: "Loading", exact: true }).click();
    await expect(
      page.getByText("Opening the local field", { exact: true }),
    ).toBeVisible();

    await page.getByRole("button", { name: "Empty", exact: true }).click();
    await expect(
      page.getByText("No published result matches", { exact: true }),
    ).toBeVisible();

    await page.getByRole("button", { name: "Error", exact: true }).click();
    await expect(
      page.getByRole("button", { name: "Try the check again" }),
    ).toBeVisible();

    await page
      .getByRole("button", { name: "Permission limited", exact: true })
      .click();
    await expect(
      page.getByText("Private project context stays private", { exact: true }),
    ).toBeVisible();
  });

  test("viewport, material, and source controls change real state", async ({
    page,
  }) => {
    await openWorkbench(page);

    await page.getByRole("button", { name: "Mobile preview" }).click();
    await expect(page.locator('[data-preview-size="mobile"]')).toBeVisible();

    await page.getByRole("button", { name: "Workspace register" }).click();
    await expect(
      page.locator('[data-ui-foundation="buffalo-workbench"]'),
    ).toHaveAttribute("data-material", "workspace");

    await page.getByRole("tab", { name: "References" }).click();
    await page.getByRole("textbox", { name: "Filter references" }).fill("Felt");
    await expect(page.getByRole("link", { name: /Felt/ })).toBeVisible();
    await expect(page.getByRole("link", { name: /Glide/ })).toHaveCount(0);
  });

  test("runtime exports remain a secondary collapsed maintainer reference", async ({
    page,
  }) => {
    await openWorkbench(page);
    const inventory = page.getByText("Runtime component exports");
    await expect(inventory).toBeVisible();
    await expect(page.locator("[data-component-name]").first()).toBeHidden();
    await inventory.click();
    await expect(page.locator('[data-component-name="Button"]')).toBeVisible();
    await expect(
      page.getByText(
        "Maintainer reference only. An export is not proof of a complete designed pattern.",
      ),
    ).toBeVisible();
    await expect(
      page.getByText("Every component, in the system it belongs to."),
    ).toHaveCount(0);
    await expect(
      page.getByText("Published openings", { exact: true }),
    ).toHaveCount(0);
  });

  test("mobile inspector is a focus-restoring overlay and layout does not overflow", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await openWorkbench(page);

    const inspector = page.getByRole("button", {
      name: "Inspect selected object",
    });
    await inspector.click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await expect(page.getByText("Object inspector")).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(inspector).toBeFocused();

    const dimensions = await page.evaluate(() => ({
      clientWidth: document.documentElement.clientWidth,
      scrollWidth: document.documentElement.scrollWidth,
    }));
    expect(dimensions.scrollWidth).toBeLessThanOrEqual(dimensions.clientWidth);
  });

  test("keyboard focus and reduced motion remain explicit", async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await openWorkbench(page);

    await page.keyboard.press("Tab");
    const focused = page.locator(":focus");
    await expect(focused).toBeVisible();
    const focusStyle = await focused.evaluate((element) => {
      const style = getComputedStyle(element);
      return {
        outlineStyle: style.outlineStyle,
        outlineWidth: style.outlineWidth,
      };
    });
    expect(focusStyle.outlineStyle).not.toBe("none");
    expect(Number.parseFloat(focusStyle.outlineWidth)).toBeGreaterThanOrEqual(
      2,
    );

    const duration = await page
      .locator('[data-ui-foundation="buffalo-workbench"]')
      .evaluate((element) =>
        getComputedStyle(element).getPropertyValue("--bp-motion-layer").trim(),
      );
    expect(duration).toBe("0ms");
  });

  test("public and workspace surfaces inherit one Settle timing grammar", async ({
    page,
  }) => {
    await openWorkbench(page);

    const motion = await page
      .locator('[data-ui-foundation="buffalo-workbench"]')
      .evaluate((element) => {
        const style = getComputedStyle(element);
        return {
          micro: style.getPropertyValue("--bp-motion-micro").trim(),
          exit: style.getPropertyValue("--bp-motion-exit").trim(),
          move: style.getPropertyValue("--bp-motion-move").trim(),
          enter: style.getPropertyValue("--bp-motion-enter").trim(),
          settle: style.getPropertyValue("--bp-motion-settle").trim(),
        };
      });

    expect(motion).toEqual({
      micro: "150ms",
      exit: "200ms",
      move: "300ms",
      enter: "320ms",
      settle: "420ms",
    });
  });
});
