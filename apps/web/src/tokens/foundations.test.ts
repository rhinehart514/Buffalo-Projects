import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import { FOUNDATIONS } from "./foundations";

const css = readFileSync(join(__dirname, "../styles/foundations.css"), "utf8");

function cssColor(name: string): [number, number, number, number] {
  const match = new RegExp(
    `--color-${name}:\\s*oklch\\(\\s*([\\d.]+)%\\s+([\\d.]+)\\s+([\\d.]+)(?:\\s*/\\s*([\\d.]+)%)?\\s*\\)`,
  ).exec(css);
  if (!match) {
    throw new Error(`foundations.css has no --color-${name}`);
  }
  const [, l, c, h, a] = match;
  return [
    Number(l),
    Number(c),
    Number(h),
    a === undefined ? 1 : Number(a) / 100,
  ];
}

function linear(channel: number): number {
  const v = channel / 255;
  return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
}

function oklch(value: string): [number, number, number, number] {
  let r: number,
    g: number,
    b: number,
    alpha = 1;
  const rgba = /rgba\((\d+),\s*(\d+),\s*(\d+),\s*([\d.]+)\)/.exec(value);
  if (rgba) {
    [r, g, b] = [rgba[1], rgba[2], rgba[3]].map(Number) as [
      number,
      number,
      number,
    ];
    alpha = Number(rgba[4]);
  } else {
    const hex = value.replace("#", "");
    [r, g, b] = [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16)) as [
      number,
      number,
      number,
    ];
  }
  const [lr, lg, lb] = [r, g, b].map(linear) as [number, number, number];
  const l = Math.cbrt(
    0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb,
  );
  const m = Math.cbrt(
    0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb,
  );
  const s = Math.cbrt(
    0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb,
  );
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  const H = ((Math.atan2(B, A) * 180) / Math.PI + 360) % 360;
  return [L * 100, Math.hypot(A, B), H, alpha];
}

const CSS_NAME: Record<keyof typeof FOUNDATIONS, string> = {
  canvas: "canvas",
  card: "card",
  well: "well",
  hover: "hover",
  ink: "ink",
  ink2: "ink-2",
  ink3: "ink-3",
  inverse: "inverse",
  line: "line",
  lineStrong: "line-strong",
  action: "action",
  actionHover: "action-hover",
  actionPressed: "action-pressed",
  brand: "brand",
  brandOn: "brand-on",
  link: "link",
  live: "live",
  liveTint: "live-tint",
  success: "success",
  successInk: "success-ink",
  warn: "warn",
  warnInk: "warn-ink",
  error: "error",
  errorInk: "error-ink",
  heat0: "heat-0",
};

describe("FOUNDATIONS mirrors foundations.css", () => {
  for (const [key, value] of Object.entries(FOUNDATIONS)) {
    it(`${key} equals --color-${CSS_NAME[key as keyof typeof FOUNDATIONS]}`, () => {
      const [l, c, h, a] = cssColor(CSS_NAME[key as keyof typeof FOUNDATIONS]);
      const [el, ec, eh, ea] = oklch(value);
      expect(Math.abs(l - el)).toBeLessThan(0.2);
      expect(Math.abs(c - ec)).toBeLessThan(0.004);
      if (c > 0.02) {
        expect(Math.abs(h - eh)).toBeLessThan(1.5);
      }
      expect(Math.abs(a - ea)).toBeLessThan(0.005);
    });
  }
});

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [
    number,
    number,
  ];
  return (hi + 0.05) / (lo + 0.05);
}

describe("every text color passes WCAG AA on every ground it sits on", () => {
  const grounds = ["canvas", "card", "well", "hover"] as const;
  const texts = [
    "ink",
    "ink2",
    "ink3",
    "link",
    "successInk",
    "warnInk",
    "errorInk",
  ] as const;
  for (const text of texts) {
    for (const ground of grounds) {
      it(`${text} on ${ground}`, () => {
        expect(
          contrast(FOUNDATIONS[text], FOUNDATIONS[ground]),
        ).toBeGreaterThanOrEqual(4.5);
      });
    }
  }
  for (const fill of ["action", "actionHover", "actionPressed"] as const) {
    it(`inverse on ${fill}`, () => {
      expect(
        contrast(FOUNDATIONS.inverse, FOUNDATIONS[fill]),
      ).toBeGreaterThanOrEqual(4.5);
    });
  }
});
