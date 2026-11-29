import assert from "node:assert/strict";
import { describe, it } from "node:test";

import {
  PEN_FROM_TOKEN,
  applyScript,
  loadTokens,
  penColor,
  penDiff,
  penVariables,
  resolve,
} from "./tokens-to-pen.mjs";

describe("tokens-to-pen", () => {
  it("writes CSS colours as pen.dev hex", () => {
    assert.equal(penColor("#1e5be6"), "#1E5BE6");
    assert.equal(penColor("#fff"), "#FFFFFF");
    assert.equal(penColor("rgb(255 255 255 / 84%)"), "#FFFFFFD6");
    assert.equal(penColor("rgba(20, 24, 28, 0.07)"), "#14181C12");
  });

  it("follows references and reads a night value through them", () => {
    const tokens = new Map([
      ["a", { $value: "{b}" }],
      [
        "b",
        {
          $value: "#ffffff",
          $extensions: { "buffalo.modes": { "theme.night": "#000000" } },
        },
      ],
    ]);
    assert.equal(resolve(tokens, "a"), "#ffffff");
    assert.equal(resolve(tokens, "a", "theme.night"), "#000000");
  });

  it("resolves every mapped Library variable from the real sources", () => {
    const variables = penVariables(loadTokens());
    assert.deepEqual(
      Object.keys(variables).sort(),
      Object.keys(PEN_FROM_TOKEN).sort(),
    );
    assert.equal(variables["size-control"].value, 40);
    assert.equal(variables["ink-primary"].type, "color");
  });

  it("reports changed values and Library variables with no token", () => {
    const current = {
      "size-control": { type: "number", value: 32 },
      "radius-plate": {
        type: "number",
        value: [
          { value: 24, theme: { look: "lake" } },
          { value: 16, theme: { look: "instrument" } },
        ],
      },
      "type-body": { type: "number", value: 16 },
    };
    const next = {
      "size-control": { type: "number", value: 40 },
      "radius-plate": { type: "number", value: 16 },
    };
    const { changes, unmapped } = penDiff(current, next);
    assert.deepEqual(
      changes.map((c) => c.name),
      ["size-control", "radius-plate"],
    );
    assert.deepEqual(unmapped, ["type-body"]);
  });

  it("produces an execute input that replaces the variables once", () => {
    const script = applyScript({ x: { type: "number", value: 1 } });
    assert.equal(script.match(/SetVariables\(/g).length, 1);
  });
});
