import assert from "node:assert/strict";
import { test } from "node:test";

import {
  apca,
  emitForm,
  modeRules,
  rgbOf,
  roleVarName,
  wcag,
} from "./token-forms.mjs";

test("one source colour emits the exact legacy HSL channel strings", () => {
  // These strings are what the lake roles shipped as before the tiers; a
  // drift in rounding would change every hsl(var(--x)) consumer.
  assert.equal(emitForm("#f2f5f7", "hsl:2"), "204 23.81% 95.88%");
  assert.equal(emitForm("#0f1b26", "hsl:2"), "208.7 43.4% 10.39%");
  assert.equal(emitForm("#ffffff", "hsl:2"), "0 0% 100%");
  assert.equal(emitForm("#0875cf", "hsl:4"), "207.1357 92.5581% 42.1569%");
  assert.equal(
    emitForm("#51abf6", "hsl:6/0.11"),
    "207.272727 90.163934% 64.117647% / 0.11",
  );
  assert.equal(
    emitForm("#0875cf", "hslfn:4"),
    "hsl(207.1357 92.5581% 42.1569%)",
  );
  assert.equal(emitForm("#51abf6", "rgb/32%"), "rgb(81 171 246 / 32%)");
});

test("role paths become kebab custom property names", () => {
  assert.equal(roleVarName(["ink", "onAccent"]), "--ink-on-accent");
  assert.equal(roleVarName(["accent", "fillHover"]), "--accent-fill-hover");
  assert.equal(roleVarName(["status", "live", "ink"]), "--status-live-ink");
});

test("a mode emits its media trigger, and attribute selectors only when asked", () => {
  const axis = { attribute: "data-theme" };
  const trigger = { media: "(prefers-color-scheme: dark)", attribute: false };
  assert.deepEqual(
    modeRules({ selector: "[data-instrument]", axis, value: "night", trigger }),
    [{ media: "(prefers-color-scheme: dark)", selector: "[data-instrument]" }],
  );
  const rules = modeRules({
    selector: ".bp-system",
    axis,
    value: "night",
    trigger: { attribute: true },
  });
  assert.deepEqual(rules, [
    {
      media: null,
      selector:
        '.bp-system[data-theme="night"],\n[data-theme="night"] .bp-system',
    },
  ]);
});

test("contrast maths matches the audit's known failures", () => {
  const white = rgbOf("#ffffff");
  assert.equal(Math.round(wcag(rgbOf("#51abf6"), white) * 100) / 100, 2.47);
  assert.equal(
    Math.round(wcag(rgbOf("#6b727a"), rgbOf("#e1e4e7")) * 100) / 100,
    3.81,
  );
  assert.ok(Math.abs(apca(rgbOf("#000000"), white) - 106) < 1);
  assert.deepEqual(rgbOf("0 0% 100%"), { r: 1, g: 1, b: 1, alpha: 1 });
});
