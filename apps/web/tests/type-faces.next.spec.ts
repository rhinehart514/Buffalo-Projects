import { test, expect, type Page } from "@playwright/test";

/*
 * Cal Sans draws its word space at 0.155em, and its tabular figures widen the
 * space to 0.6em. So below 15px (or with tight tracking) its words run
 * together ("EventsinBuffalo"), and under the site's tabular-nums default
 * they drift apart ("Breakfast  with  Champions"). Both shipped on 12/16.
 * This reads computed styles, so it catches text that inherits the face from
 * a heading rule as well as text that sets it.
 */

const ROUTES = [
  "/",
  "/map",
  "/jobs",
  "/events",
  "/organizations",
  "/funding",
  "/projects",
  "/jobs?show=new",
  "/reports",
  "/about",
] as const;

/** Detail pages, reached from the first row of their list. */
const DETAILS = [
  // A job's slug ends in its short id; the list's own links (/jobs/pay) don't.
  { list: "/jobs", link: "^/jobs/[a-z0-9-]+-[a-z0-9]{5,8}$" },
  { list: "/organizations", link: "^/organizations/(?!add$)[a-z0-9-]+$" },
  { list: "/funding", link: "^/funding/[a-z0-9-]+$" },
] as const;

const MIN_DISPLAY_PX = 15;

type Offence = { text: string; size: number; numeric: string; why: string };

async function displayFaceOffences(page: Page): Promise<Offence[]> {
  await page.evaluate(() => document.fonts.ready);
  return page.evaluate((min) => {
    const out: { text: string; size: number; numeric: string; why: string }[] =
      [];
    const walker = document.createTreeWalker(
      document.body,
      NodeFilter.SHOW_TEXT,
    );
    const seen = new Set<Element>();
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      const el = node.parentElement;
      if (!el || seen.has(el) || !node.textContent?.trim()) continue;
      seen.add(el);
      // The wordmark is a logo, drawn at 13 on purpose.
      if (el.closest('[aria-label="Buffalo Projects home"]')) continue;
      const style = getComputedStyle(el);
      if (style.visibility === "hidden" || style.display === "none") continue;
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) continue;
      const first = style.fontFamily.split(",")[0]?.replace(/["']/g, "").trim();
      if (first !== "Cal Sans") continue;
      const size = parseFloat(style.fontSize);
      const text = node.textContent.trim().slice(0, 60);
      if (size < min) {
        out.push({
          text,
          size,
          numeric: style.fontVariantNumeric,
          why: `Cal Sans at ${size}px`,
        });
      }
      if (style.fontVariantNumeric.includes("tabular-nums")) {
        out.push({
          text,
          size,
          numeric: style.fontVariantNumeric,
          why: "Cal Sans with tabular-nums",
        });
      }
    }
    return out;
  }, MIN_DISPLAY_PX);
}

const FIX =
  "Cal Sans is for titles and numbers at 15px and above, always with proportional figures. " +
  "Below 15px use the reading face (font-family: var(--font-sans), or the font-sans class on a heading, " +
  "which inherits Cal Sans from the h1/h2 base rule). Next to font-family: var(--font-display) " +
  "write font-variant-numeric: normal. DESIGN.md rule 7.";

for (const width of [390, 1440]) {
  test.describe(`display face at ${width}px`, () => {
    test.use({ viewport: { width, height: 900 } });
    // A dev server compiles each route on first visit.
    test.setTimeout(120_000);

    for (const route of ROUTES) {
      test(`${route} sets Cal Sans only where it reads`, async ({ page }) => {
        await page.goto(route, { waitUntil: "load" });
        const offences = await displayFaceOffences(page);
        expect(
          offences,
          `${FIX}\n${JSON.stringify(offences, null, 1)}`,
        ).toEqual([]);
      });
    }

    for (const { list, link } of DETAILS) {
      test(`a record from ${list} sets Cal Sans only where it reads`, async ({
        page,
      }) => {
        await page.goto(list, { waitUntil: "load" });
        const href = await page.evaluate(
          (pattern) =>
            [...document.querySelectorAll("a[href]")]
              .map((a) => a.getAttribute("href") ?? "")
              .find((h) => new RegExp(pattern).test(h)) ?? null,
          link,
        );
        expect(href, `a record linked from ${list}`).not.toBeNull();
        await page.goto(href!, { waitUntil: "load" });
        const offences = await displayFaceOffences(page);
        expect(
          offences,
          `${FIX}\n${JSON.stringify(offences, null, 1)}`,
        ).toEqual([]);
      });
    }
  });
}
