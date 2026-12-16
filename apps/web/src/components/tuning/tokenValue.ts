/**
 * What control a token value gets in the tuning pane: a colour picker for a
 * plain OKLCH colour, a slider for one number with a unit, text for the
 * rest (shadows, curves, font stacks, calc()).
 */

export interface Slider {
  kind: "number";
  number: number;
  unit: string;
  min: number;
  max: number;
  step: number;
}

export interface Colour {
  kind: "color";
  hex: string;
  /** The value as written, whose function name and alpha a picked colour keeps. */
  source: string;
}

export type Control = Slider | Colour | { kind: "text" };

const NUMBER = /^(-?\d*\.?\d+)(px|rem|em|ms|s|%)?$/u;
const OKLCH =
  /^oklch\((-?[\d.]+)%\s+([\d.]+)\s+([\d.]+)(?:\s*\/\s*([\d.]+%?))?\)$/u;

function rounded(value: number, places: number) {
  const factor = 10 ** places;
  return Math.round(value * factor) / factor;
}

function sliderRange(name: string, number: number, unit: string) {
  const wide = Math.abs(number) * 3;
  switch (unit) {
    case "px":
      return { min: 0, max: Math.max(48, Math.ceil(wide)), step: 1 };
    case "rem":
      return { min: 0, max: Math.max(4, wide), step: 0.0625 };
    case "em":
      return Math.abs(number) < 0.2
        ? { min: -0.1, max: 0.1, step: 0.001 }
        : { min: 0, max: Math.max(2, wide), step: 0.005 };
    case "ms":
      return { min: 0, max: Math.max(1000, wide), step: 10 };
    case "s":
      return { min: 0, max: Math.max(5, wide), step: 0.1 };
    case "%":
      return { min: 0, max: 100, step: 1 };
    default:
      if (name.includes("weight")) {
        return { min: 100, max: 900, step: 100 };
      }
      if (!Number.isInteger(number) || number < 5) {
        return { min: 0, max: Math.max(2.5, wide), step: 0.01 };
      }
      return { min: 0, max: Math.max(100, wide), step: 1 };
  }
}

export function controlFor(name: string, value: string): Control {
  const number = NUMBER.exec(value);
  if (number) {
    const parsed = Number(number[1]);
    const unit = number[2] ?? "";
    return {
      kind: "number",
      number: parsed,
      unit,
      ...sliderRange(name, parsed, unit),
    };
  }
  const colour = OKLCH.exec(value);
  if (colour) {
    return {
      kind: "color",
      hex: oklchToHex(
        Number(colour[1]) / 100,
        Number(colour[2]),
        Number(colour[3]),
      ),
      source: value,
    };
  }
  return { kind: "text" };
}

/** The value a slider position writes: the number in its unit, without float noise. */
export function sliderValue(slider: Slider, number: number) {
  const places = String(slider.step).split(".")[1]?.length ?? 0;
  return `${rounded(number, places)}${slider.unit}`;
}

/** The value a picked colour writes: the source's OKLCH numbers swapped, its alpha kept. */
export function pickedValue(colour: Colour, hex: string) {
  const { lightness, chroma, hue } = hexToOklch(hex);
  const numbers = `${rounded(lightness * 100, 1)}% ${rounded(chroma, 3)} ${rounded(hue, 1)}`;
  return colour.source.replace(/\(-?[\d.]+%\s+[\d.]+\s+[\d.]+/u, `(${numbers}`);
}

// Björn Ottosson's OKLab matrices (https://bottosson.github.io/posts/oklab/).

function toGamma(channel: number) {
  const clamped = Math.min(1, Math.max(0, channel));
  return clamped <= 0.0031308
    ? 12.92 * clamped
    : 1.055 * clamped ** (1 / 2.4) - 0.055;
}

function toLinear(channel: number) {
  return channel <= 0.04045
    ? channel / 12.92
    : ((channel + 0.055) / 1.055) ** 2.4;
}

export function oklchToHex(lightness: number, chroma: number, hue: number) {
  const radians = (hue * Math.PI) / 180;
  const a = chroma * Math.cos(radians);
  const b = chroma * Math.sin(radians);
  const l = (lightness + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (lightness - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (lightness - 0.0894841775 * a - 1.291485548 * b) ** 3;
  const rgb = [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
  return `#${rgb
    .map((channel) =>
      Math.round(toGamma(channel) * 255)
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`;
}

export function hexToOklch(hex: string) {
  const [red = 0, green = 0, blue = 0] = [1, 3, 5].map((at) =>
    toLinear(parseInt(hex.slice(at, at + 2), 16) / 255),
  );
  const l = Math.cbrt(
    0.4122214708 * red + 0.5363325363 * green + 0.0514459929 * blue,
  );
  const m = Math.cbrt(
    0.2119034982 * red + 0.6806995451 * green + 0.1073969566 * blue,
  );
  const s = Math.cbrt(
    0.0883024619 * red + 0.2817188376 * green + 0.6299787005 * blue,
  );
  const lightness = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
  const a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const bAxis = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  const chroma = Math.sqrt(a * a + bAxis * bAxis);
  const hue =
    chroma < 0.0005 ? 0 : ((Math.atan2(bAxis, a) * 180) / Math.PI + 360) % 360;
  return { lightness, chroma, hue };
}
