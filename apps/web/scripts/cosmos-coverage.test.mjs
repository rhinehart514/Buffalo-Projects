import assert from "node:assert/strict";
import { test } from "node:test";

import { componentsIn, findMissingFixtures } from "./cosmos-coverage.mjs";

const ui = componentsIn({
  layer: "ui",
  entries: [
    { name: "Face.tsx", directory: false },
    { name: "AgentFace.tsx", directory: false },
    { name: "Button.test.tsx", directory: false },
    { name: "Button.stories.tsx", directory: false },
    { name: "Rows.module.css", directory: false },
    { name: "fieldShared.tsx", directory: false },
  ],
});

test("tests, stories, css and shared helpers are not components", () => {
  assert.deepEqual(
    ui.map(({ name }) => name),
    ["Face", "AgentFace"],
  );
});

test("a patterns folder is one component, and hooks are skipped", () => {
  const patterns = componentsIn({
    layer: "patterns",
    entries: [
      { name: "Say", directory: true },
      { name: "Sheet.tsx", directory: false },
      { name: "useReturnFocus.ts", directory: false },
    ],
  });
  assert.deepEqual(
    patterns.map(({ name }) => name),
    ["Say", "Sheet"],
  );
});

test("a fixture import of AgentFace does not cover Face", () => {
  const missing = findMissingFixtures(ui, [
    'import { AgentFace } from "@/components/ui/AgentFace";',
  ]);
  assert.deepEqual(
    missing.map(({ name }) => name),
    ["Face"],
  );
});

test("a component imported by any fixture is covered, including folder files", () => {
  const patterns = componentsIn({
    layer: "patterns",
    entries: [{ name: "Say", directory: true }],
  });
  assert.deepEqual(
    findMissingFixtures(patterns, [
      'import { say } from "@/components/patterns/Say/say";',
    ]),
    [],
  );
  assert.equal(findMissingFixtures(patterns, []).length, 1);
});
