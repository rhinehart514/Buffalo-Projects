// Design-system lint: outtrue's rules over the Tailwind classes in app/ and
// src/. Run from apps/web (`pnpm lint:design-system`); folder settings are
// relative to it. Existing violations are counted per file in
// scripts/design-system-baseline.json; a file over or under its count fails,
// so the debt only shrinks. After a fix, `pnpm lint:design-system:baseline`
// records the lower count.
import { defineConfig } from "oxlint";
import recommended from "outtrue/configs/recommended.json" with { type: "json" };

import recorded from "./scripts/design-system-baseline.json" with { type: "json" };

// DESIGN_BASELINE=off lints with no allowance, which is how the baseline is
// recorded in the first place.
const baseline: Record<string, Record<string, number>> = process.env[
  "DESIGN_BASELINE"
] === "off"
  ? {}
  : recorded;

// Each rule with its options; a rule's per-file allowance is added from the
// baseline.
const RULES = {
  "classname-passthrough": {},
  "closed-variants": {},
  "icon-button-label": {},
  "index-in-sync": {
    index: "src/components/INDEX.md",
    primitives: ["src/components/ui", "src/components/patterns"],
    ignore: [
      "\\.test\\.",
      "\\.stories\\.",
      "fieldShared",
      "buffaloMarkDots",
      "useReturnFocus",
      "Say/",
    ],
  },
  "known-tokens": { theme: ["src/styles/foundations.css"] },
  "layout-only-classname": {},
  "no-important": {},
  "no-raw-values": {},
  "no-reach-in-selectors": {},
  "no-rebuilt-primitives": {
    overlay: "Sheet",
    elements: {
      button: "Button",
      input: "Input",
      "input[type=checkbox]": "Checkbox",
      "input[type=radio]": "SegmentedControl or ChoiceCard",
      "input[type=range]": "",
      "input[type=file]": "",
      "input[type=hidden]": "",
      select: "Select",
      textarea: "Textarea",
    },
  },
  "no-template-classname": {},
  "one-way-imports": {
    layers: ["src/components/ui", "src/components/patterns", "app"],
  },
  "prefer-shorthand": {},
  "primitive-naming": {},
  "semantic-tokens-only": {},
};

export default defineConfig({
  extends: [recommended],
  categories: { correctness: "off" },
  plugins: [],
  settings: {
    "design-system": { primitives: "src/components/ui" },
  },
  ignorePatterns: [
    "**/*.test.tsx",
    "**/*.stories.tsx",
    "**/*.fixture.tsx",
    "src/test/**",
  ],
  rules: Object.fromEntries(
    Object.entries(RULES).map(([rule, options]) => [
      `design-system/${rule}`,
      ["error", { ...options, baseline: baseline[rule] ?? {} }],
    ]),
  ),
});
