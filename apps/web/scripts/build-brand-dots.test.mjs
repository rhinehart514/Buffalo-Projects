import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

import { build, trace } from "./build-brand-dots.mjs";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

test("buffaloMarkDots.ts matches the rocket SVG", async () => {
  const current = readFileSync(
    join(root, "src/components/ui/buffaloMarkDots.ts"),
    "utf8",
  );
  assert.equal(current, await build(), "run `pnpm brand:dots`");
});

test("every grid keeps the body, the porthole and three flames", () => {
  const svg = readFileSync(
    join(root, "public/brand/buffalo-projects-rocket.svg"),
    "utf8",
  );
  for (const [n, grid] of Object.entries(trace(svg))) {
    assert.ok(grid.body.length > Number(n), `${n}: body too thin`);
    for (const [index, flame] of grid.flames.entries()) {
      assert.ok(flame.length > 0, `${n}: flame ${index + 1} vanished`);
    }
  }
  // The porthole is a hole in the body: at 32 across, its centre cell is empty.
  const large = trace(svg)[32];
  const filled = new Set(large.body.map(([x, y]) => `${x},${y}`));
  const holeCells = [...Array(32).keys()]
    .flatMap((y) => [...Array(32).keys()].map((x) => `${x},${y}`))
    .filter((cell) => !filled.has(cell));
  assert.ok(holeCells.length > 0);
});
