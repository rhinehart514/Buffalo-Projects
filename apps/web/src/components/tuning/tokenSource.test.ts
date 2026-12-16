import { readFileSync } from "node:fs";
import path from "node:path";

import { describe, expect, it } from "vitest";

import { parseTokens, writeTokens } from "./tokenSource";
import {
  controlFor,
  hexToOklch,
  oklchToHex,
  pickedValue,
  sliderValue,
} from "./tokenValue";

import { FOUNDATIONS } from "@/tokens/foundations";

const css = readFileSync(
  path.join(__dirname, "../../styles/foundations.css"),
  "utf8",
);

const valueOf = (name: string) =>
  parseTokens(css).find((token) => token.name === name)?.value ?? "";

describe("parseTokens", () => {
  const tokens = parseTokens(css);
  const byName = new Map(tokens.map((token) => [token.name, token]));

  it("reads every declaration in @theme and :root, and nothing else", () => {
    expect(tokens.length).toBeGreaterThan(130);
    expect(new Set(tokens.map((token) => token.name)).size).toBe(tokens.length);
    expect(tokens.some((token) => token.name.includes("*"))).toBe(false);
    expect(byName.has("--radix-accordion-content-height")).toBe(false);
  });

  it("groups tokens under the file's own headings", () => {
    expect(byName.get("--color-ink")?.group).toBe("Color");
    expect(byName.get("--text-body")?.group).toBe("Type");
    expect(byName.get("--radius-card")?.group).toBe("Shape");
    expect(byName.get("--ease-snap")?.group).toBe("Motion");
    expect(byName.get("--spacing")?.group).toBe("Space");
    expect(byName.get("--container-page")?.group).toBe("Widths");
    expect(byName.get("--duration-reveal")?.group).toBe("Duration");
    expect(byName.get("--page-gutter")?.group).toBe("Page");
  });

  it("collapses a value written over several lines", () => {
    // --color-well is wrapped over three lines; --color-canvas is one.
    expect(byName.get("--color-well")?.value).toBe(
      byName.get("--color-canvas")?.value,
    );
    expect(byName.get("--radius-card")?.value).toBe("10px");
  });
});

describe("writeTokens", () => {
  it("changes only the named lines", () => {
    const result = writeTokens(css, {
      "--radius-card": "12px",
      "--spacing": "0.3rem",
    });
    expect(result.ok).toBe(true);
    if (!result.ok) {
      return;
    }
    const before = css.split("\n");
    const after = result.css.split("\n");
    expect(after).toHaveLength(before.length);
    const differing = after.filter((line, index) => line !== before[index]);
    expect(differing).toEqual([
      "  --radius-card: 12px; /* cards, modals */",
      "  --spacing: 0.3rem;",
    ]);
    expect(
      parseTokens(result.css).find((token) => token.name === "--spacing")
        ?.value,
    ).toBe("0.3rem");
  });

  it("refuses an unknown name or a value that would escape its declaration", () => {
    expect(writeTokens(css, { "--not-a-token": "1px" }).ok).toBe(false);
    expect(
      writeTokens(css, { "--spacing": "1px; } body { color: red" }).ok,
    ).toBe(false);
    expect(writeTokens(css, { "--spacing": "1px /* x */" }).ok).toBe(false);
    expect(writeTokens(css, { "--spacing": " " }).ok).toBe(false);
  });
});

describe("token controls", () => {
  it("round-trips the action blue through the picker", () => {
    expect(oklchToHex(0.573, 0.214, 258)).toBe(
      FOUNDATIONS.action.toLowerCase(),
    );
    const { lightness, chroma, hue } = hexToOklch(FOUNDATIONS.action);
    expect(lightness).toBeCloseTo(0.573, 2);
    expect(chroma).toBeCloseTo(0.214, 2);
    expect(hue).toBeCloseTo(258, 0);
  });

  it("keeps a colour's alpha when the picker changes it", () => {
    const control = controlFor(
      "--color-live-tint",
      valueOf("--color-live-tint"),
    );
    expect(control.kind).toBe("color");
    if (control.kind !== "color") {
      return;
    }
    expect(pickedValue(control, FOUNDATIONS.error)).toMatch(
      /^oklch\(57\.\d% 0\.2\d+ 27(\.\d)? \/ 8%\)$/u,
    );
  });

  it("gives one number with a unit a slider and the rest text", () => {
    const radius = controlFor("--radius-card", "10px");
    expect(radius).toMatchObject({ kind: "number", number: 10, unit: "px" });
    if (radius.kind === "number") {
      expect(sliderValue(radius, 12.4)).toBe("12px");
    }
    const spacing = controlFor("--spacing", "0.25rem");
    if (spacing.kind === "number") {
      expect(sliderValue(spacing, 0.3125)).toBe("0.3125rem");
    }
    expect(controlFor("--shadow-card", valueOf("--shadow-card")).kind).toBe(
      "text",
    );
  });
});
