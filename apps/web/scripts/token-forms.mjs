/**
 * Pure helpers for scripts/build-tokens.mjs: the output forms a single source
 * colour is emitted in, mode selectors, and contrast maths. Kept separate so
 * scripts/token-build.test.mjs can pin them without running the build.
 */
import { converter, parse, wcagContrast } from "culori";

const toRgb = converter("rgb");

/** Rounded to `decimals`, trailing zeros dropped (42.10 → "42.1"). */
function fixed(n, decimals) {
  return String(+n.toFixed(decimals));
}

/** Any CSS colour → { r, g, b, alpha } in 0..1 sRGB, or null. */
export function rgbOf(value) {
  const text = String(value).trim();
  const channels = text.match(
    /^(-?[\d.]+)\s+([\d.]+)%\s+([\d.]+)%(?:\s*\/\s*([\d.]+%?))?$/,
  );
  const parsed = parse(
    channels
      ? `hsl(${channels[1]} ${channels[2]}% ${channels[3]}%${channels[4] ? ` / ${channels[4]}` : ""})`
      : text,
  );
  if (!parsed) return null;
  const c = toRgb(parsed);
  return { r: c.r, g: c.g, b: c.b, alpha: c.alpha ?? 1 };
}

/** sRGB colour → "H S% L%" at a fixed precision. Exact HSL maths (no culori
 *  hue fallback), so an achromatic colour reads "0 0% 100%". */
export function hslChannels(value, decimals) {
  const c = rgbOf(value);
  if (!c) throw new Error(`Unparseable color: ${value}`);
  const { r, g, b } = c;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  let h = 0;
  let s = 0;
  if (d > 0) {
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    if (max === r) h = ((g - b) / d) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  return `${fixed(h, decimals)} ${fixed(s * 100, decimals)}% ${fixed(l * 100, decimals)}%`;
}

/** sRGB colour → "rgb(R G B / A)" with 0..255 integer channels. */
export function rgbAlpha(value, alpha) {
  const c = rgbOf(value);
  if (!c) throw new Error(`Unparseable color: ${value}`);
  const ch = (x) => Math.round(x * 255);
  return `rgb(${ch(c.r)} ${ch(c.g)} ${ch(c.b)} / ${alpha})`;
}

/**
 * Emit a resolved source value in a named form:
 *   "hsl:N"      → "H S% L%" channels at N decimals (for hsl(var(--x)))
 *   "hsl:N/A"    → the same channels with " / A"
 *   "hslfn:N"    → "hsl(H S% L%)"
 *   "rgb/A"      → "rgb(R G B / A)"
 * "var" is handled by the caller (it needs the referenced role's name).
 */
export function emitForm(value, form) {
  const hsl = form.match(/^hsl:(\d+)(?:\/(.+))?$/);
  if (hsl) {
    const channels = hslChannels(value, Number(hsl[1]));
    return hsl[2] ? `${channels} / ${hsl[2]}` : channels;
  }
  const hslfn = form.match(/^hslfn:(\d+)$/);
  if (hslfn) return `hsl(${hslChannels(value, Number(hslfn[1]))})`;
  const rgb = form.match(/^rgb\/(.+)$/);
  if (rgb) return rgbAlpha(value, rgb[1]);
  throw new Error(`Unknown token form "${form}"`);
}

/** camelCase or kebab path segments → a custom property name. */
export function roleVarName(segments) {
  return `--${segments
    .map((s) =>
      String(s)
        .replace(/([a-z0-9])([A-Z])/g, "$1-$2")
        .toLowerCase(),
    )
    .join("-")}`;
}

/**
 * Selectors for one mode value of a scope. A media trigger wraps the scope's
 * own selector; an attribute trigger matches the attribute on the scope root
 * or on any ancestor. Both may be on at once.
 */
export function modeRules({ selector, axis, value, trigger }) {
  const rules = [];
  if (trigger.media) rules.push({ media: trigger.media, selector });
  if (trigger.attribute) {
    const attr = `[${axis.attribute}="${value}"]`;
    const parts = selector.split(",").map((s) => s.trim());
    rules.push({
      media: null,
      selector: parts
        .flatMap((s) => [`${s}${attr}`, `${attr} ${s}`])
        .join(",\n"),
    });
  }
  return rules;
}

/** Composite a translucent colour over an opaque one. */
export function over(top, bottom) {
  const a = top.alpha;
  return {
    r: top.r * a + bottom.r * (1 - a),
    g: top.g * a + bottom.g * (1 - a),
    b: top.b * a + bottom.b * (1 - a),
    alpha: 1,
  };
}

export function wcag(fg, bg) {
  return wcagContrast({ mode: "rgb", ...fg }, { mode: "rgb", ...bg });
}

/** APCA-W3 0.0.98G-4g lightness contrast (Lc), text on background. */
export function apca(fg, bg) {
  const y = ({ r, g, b }) =>
    0.2126729 * r ** 2.4 + 0.7151522 * g ** 2.4 + 0.072175 * b ** 2.4;
  const clamp = (v) => (v > 0.022 ? v : v + (0.022 - v) ** 1.414);
  const txt = clamp(y(fg));
  const back = clamp(y(bg));
  if (Math.abs(back - txt) < 0.0005) return 0;
  if (back > txt) {
    const sapc = (back ** 0.56 - txt ** 0.57) * 1.14;
    return sapc < 0.1 ? 0 : (sapc - 0.027) * 100;
  }
  const sapc = (back ** 0.65 - txt ** 0.62) * 1.14;
  return sapc > -0.1 ? 0 : (sapc + 0.027) * 100;
}
