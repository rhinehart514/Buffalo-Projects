import assert from "node:assert/strict";
import { test } from "node:test";
import { docCommandErrors, docLinkErrors, docPathErrors, openAiDependencies, staleBaselineKeys, tsconfigLeaks } from "./lint-workspace.mjs";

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

test("a doc naming a source file that moved fails; a path shortened from apps/web/src passes", () => {
  const tracked = ["apps/web/src/projectRecord/core.ts", "scripts/ship.mjs"];
  const doc = "Pure in `projectRecord/core.ts`.\nShip with `scripts/ship.mjs`, not `projectRecord/gone.ts`.\nA folder `jobs/` or `a.json` is not checked.";
  assert.deepEqual(docPathErrors("docs/x.md", doc, tracked), [
    "docs/x.md:2: `projectRecord/gone.ts` names no tracked file; point it at the file's current path or drop it",
  ]);
});

test("a doc link to a file that moved fails; web links, anchors and live files pass", () => {
  const doc = "[a](../product.md#bets) [b](https://x.test/y.md) [c](#here)\n[d](GONE.md#top)";
  assert.deepEqual(docLinkErrors("docs/agents/X.md", doc, (path) => path === "docs/product.md"), [
    "docs/agents/X.md:2: link to GONE.md opens nothing; point it at the file's current path or drop it",
  ]);
});

test("links into the agent tests pass only where that whole folder was taken out", () => {
  const doc = "[a](../../scripts/agent-eval/README.md)";
  assert.deepEqual(docLinkErrors("docs/agents/X.md", doc, () => false), []);
  assert.equal(docLinkErrors("docs/agents/X.md", doc, (path) => path === "scripts/agent-eval").length, 1);
});

test("a baseline key naming a missing file fails", () => {
  const baseline = { categories: { rule: [{ file: "a.ts" }, { file: "gone.ts" }] }, suppressions: [{ file: "a.ts" }] };
  assert.deepEqual(staleBaselineKeys("b.json", baseline, (file) => file === "a.ts"), ["rename or remove key gone.ts in b.json"]);
});
