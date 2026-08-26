/**
 * Showcase coverage gate for shared primitives.
 *
 * "A primitive can't ship undocumented." This parses the named *value*
 * exports from src/components/ui/index.ts (the barrel) and asserts each
 * one appears in the /design showcase. The showcase is the contract's
 * rendered proof — if a primitive is exported but never shown, this fails
 * with the explicit list of what's missing.
 *
 * It checks the *rendered* /design output (the showcase prints every
 * primitive's name in its `ComponentInventorySection`), so the test catches
 * both "added to the barrel, forgot the inventory" and "inventory lists it
 * but the page no longer renders it."
 *
 * Tagged @visual is intentionally NOT applied — this is a fast, app-only
 * structural test and should run with the normal suite. It needs only the
 * running Next app (no emulator, no auth).
 *
 * Run:  pnpm playwright test showcase-coverage
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

import { expect, test } from "@playwright/test";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const BARREL_PATH = path.resolve(__dirname, "../src/components/ui/index.ts");

/**
 * Value exports we deliberately do NOT require to appear on the showcase by
 * their own name. Every entry is an explicit, justified carve-out — never a
 * silent skip. Two kinds only:
 *
 *  1. CVA recipe factories — functions, not components; documented via the
 *     component that consumes them.
 *  2. Compound sub-parts — the `*.Sub` / `*Item` parts of a Radix-style
 *     namespaced primitive whose PARENT is on the showcase. The showcase
 *     documents `DropdownMenu` as one primitive; requiring each of its 11
 *     sub-part names as separate inventory tokens would be noise, not proof.
 *     The parent's presence is the contract.
 *
 * Anything NOT in this set is a real top-level primitive and MUST appear on
 * /design or the gate fails.
 */
const NON_RENDERABLE_EXPORTS = new Set<string>([
  // (1) CVA recipe factories
  "cardVariants",
  "badgeVariants",
  "bentoTileVariants",
  "displayVariants",
  "railVariants",
  // (2) DropdownMenu compound sub-parts — documented under `DropdownMenu`,
  // which the showcase inventory lists.
  "DropdownMenuCheckboxItem",
  "DropdownMenuContent",
  "DropdownMenuGroup",
  "DropdownMenuItem",
  "DropdownMenuPortal",
  "DropdownMenuRadioGroup",
  "DropdownMenuSeparator",
  "DropdownMenuSub",
  "DropdownMenuSubContent",
  "DropdownMenuSubTrigger",
  "DropdownMenuTrigger",
]);

/**
 * Parse the named *value* exports from the barrel. Strips `type X` exports
 * (types never render) and any explicit non-renderable carve-outs. Handles
 * both single-line and multi-line `export { ... } from "..."` blocks.
 */
function parseBarrelValueExports(source: string): string[] {
  const names = new Set<string>();
  // Match every `export { ... }` block (multi-line allowed).
  const blockRe = /export\s*\{([\s\S]*?)\}\s*from/g;
  let match: RegExpExecArray | null;
  while ((match = blockRe.exec(source)) !== null) {
    const inner = match[1] ?? "";
    for (const rawPart of inner.split(",")) {
      const part = rawPart.trim();
      if (!part) continue;
      // Skip type-only exports: `type Foo` or `type Foo as Bar`.
      if (/^type\s/.test(part)) continue;
      // Take the export-visible name (handles `Foo as Bar` → Bar).
      const asMatch = part.match(/(\w+)\s+as\s+(\w+)/);
      const name = asMatch ? asMatch[2]! : part.replace(/\s+/g, "");
      if (!/^\w+$/.test(name)) continue;
      names.add(name);
    }
  }
  return [...names].filter((n) => !NON_RENDERABLE_EXPORTS.has(n));
}

test.describe("Showcase coverage — every primitive is documented", () => {
  test("every ui value export appears on /design", async ({ page }) => {
    const source = readFileSync(BARREL_PATH, "utf8");
    const exports = parseBarrelValueExports(source);

    expect(
      exports.length,
      "Parsed zero exports from the barrel — the parser or path is wrong",
    ).toBeGreaterThan(0);

    await page.goto("/design", { waitUntil: "networkidle" });

    // Use the inventory's semantic metadata rather than searching all page
    // prose. A component name can legitimately occur in explanatory copy;
    // only a row inside the inventory proves that the export has a documented
    // home. The row itself also renders the name for human inspection.
    const inventory = page.locator(
      "[data-component-inventory] [data-component-name]",
    );
    // The inventory is inside a client-controlled Radix tab. Wait for its
    // first semantic row instead of sampling immediately after network idle;
    // production hydration can finish after the document has gone quiet.
    await expect(
      inventory.first(),
      "The /design showcase did not render its component inventory after hydration",
    ).toBeAttached();
    const inventoryNames = await inventory.evaluateAll((elements) =>
      elements
        .map((element) => element.getAttribute("data-component-name"))
        .filter((name): name is string => Boolean(name)),
    );
    const missing = exports.filter((name) => !inventoryNames.includes(name));
    const unexpected = inventoryNames.filter((name) => !exports.includes(name));

    expect(
      missing,
      missing.length === 0
        ? ""
        : `Primitives exported from ui/index.ts but missing from the /design showcase:\n` +
            missing.map((m) => `  - ${m}`).join("\n") +
            `\n\nAdd each to the showcase (its ComponentInventorySection / a live demo), ` +
            `or — if it is a non-renderable helper — add it to NON_RENDERABLE_EXPORTS in this spec with a justification.`,
    ).toEqual([]);
    expect(
      unexpected,
      unexpected.length === 0
        ? ""
        : `The /design inventory contains names that are not current ui/index.ts exports:\n` +
            unexpected.map((name) => `  - ${name}`).join("\n"),
    ).toEqual([]);
    expect(
      new Set(inventoryNames).size,
      "The /design inventory must contain one row per documented export",
    ).toBe(inventoryNames.length);
  });
});
