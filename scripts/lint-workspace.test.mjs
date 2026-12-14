import assert from "node:assert/strict";
import { test } from "node:test";
import { docCommandErrors, openAiDependencies, staleBaselineKeys, tsconfigLeaks } from "./lint-workspace.mjs";

test("a dev server's types folder in tsconfig fails, Next's own passes", () => {
  const include = [".next/types/**/*.ts", ".next-explore-review/types/**/*.ts", "node_modules/.cache/next-a/types/**/*.ts", "src"];
  assert.deepEqual(tsconfigLeaks("apps/web/tsconfig.json", { include }), [
    "apps/web/tsconfig.json: remove .next-explore-review/types/**/*.ts; a local dev server added it",
    "apps/web/tsconfig.json: remove node_modules/.cache/next-a/types/**/*.ts; a local dev server added it",
  ]);
});

test("any OpenAI package in any dependency field fails", () => {
  assert.deepEqual(openAiDependencies("apps/web/package.json", { dependencies: { zod: "1" } }), []);
  assert.deepEqual(openAiDependencies("apps/web/package.json", { devDependencies: { "@ai-sdk/OpenAI": "1" } }), [
    "apps/web/package.json: @ai-sdk/OpenAI: No OpenAI dependency (docs/architecture.md, Reading sources)",
  ]);
});

test("doc commands name scripts that exist where they run", () => {
  const root = ["check", "ship"];
  const web = ["mcp:usage", "ui:snapshot"];
  const doc = [
    "Run `pnpm check`, `mise exec -- pnpm ship -m x`, `pnpm exec firebase`, `pnpm audit --prod`.",
    "pnpm overrides live in the workspace file.",
    "Then `pnpm mcp:usage` and `pnpm --filter @buffalo/web nope` and `pnpm run gone`.",
    "```sh",
    "pnpm ui:snapshot --base x",
    "```",
  ].join("\n");
  assert.deepEqual(docCommandErrors("docs/x.md", doc, root, web), [
    "docs/x.md:3: `pnpm mcp:usage` is not a root script; write `pnpm --filter @buffalo/web mcp:usage`",
    "docs/x.md:3: `pnpm --filter @buffalo/web nope`: no such script in apps/web/package.json",
    "docs/x.md:3: `pnpm gone`: no such script",
    "docs/x.md:5: `pnpm ui:snapshot` is not a root script; write `pnpm --filter @buffalo/web ui:snapshot`",
  ]);
  assert.deepEqual(docCommandErrors("SKILL.md", "Paths are relative to `apps/web`.\n`pnpm ui:snapshot`", root, web), []);
});

test("a baseline key naming a missing file fails", () => {
  const baseline = { categories: { rule: [{ file: "a.ts" }, { file: "gone.ts" }] }, suppressions: [{ file: "a.ts" }] };
  assert.deepEqual(staleBaselineKeys("b.json", baseline, (file) => file === "a.ts"), ["rename or remove key gone.ts in b.json"]);
});
