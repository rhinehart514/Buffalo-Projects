import { converter, parse } from "culori";
import postcss from "postcss";

/**
 * Token contracts for the drift audit (scripts/audit-ui-drift.mjs):
 *
 * - every `var(--x)` read in app/ and src/ resolves to a definition somewhere
 *   (CSS, generated token CSS, inline style keys, setProperty, next/font);
 *   a fallback does not make an undefined name acceptable;
 * - token definitions that nothing reads are reported (warning only);
 * - gradients never use a blue colour stop;
 * - literal typography and motion values in CSS modules are counted so the
 *   ratchet only lets them fall;
 * - pattern CSS (src/components/patterns) writes no literal frame length,
 *   and no CSS module keeps a fallback on a var() read.
 *
 * Detectors are pure functions over `{ file, source }` records so they can be
 * tested on fixtures without a filesystem.
 */

/**
 * Custom properties that a library writes at runtime, so no source file
 * defines them. Each entry names who sets it. Add one only for a name the
 * product does not own.
 */
export const RUNTIME_CUSTOM_PROPERTIES = new Map([
  ["--active-tab-height", "Base UI Tabs indicator"],
  ["--active-tab-left", "Base UI Tabs indicator"],
  ["--active-tab-top", "Base UI Tabs indicator"],
  ["--active-tab-width", "Base UI Tabs indicator"],
  ["--anchor-height", "Base UI positioner"],
  ["--collapsible-panel-height", "Base UI Collapsible"],
  ["--anchor-width", "Base UI positioner"],
  ["--available-height", "Base UI positioner"],
  ["--available-width", "Base UI positioner"],
  ["--drawer-swipe-movement-y", "Base UI Drawer"],
  ["--drawer-swipe-strength", "Base UI Drawer"],
  ["--transform-origin", "Base UI positioner"],
  ["--radix-accordion-content-height", "Radix Accordion"],
  ["--radix-collapsible-content-height", "Radix Collapsible"],
  ["--radix-popover-content-transform-origin", "Radix Popover"],
  ["--radix-tooltip-content-transform-origin", "Radix Tooltip"],
]);
const RUNTIME_PREFIXES = [["--tw-", "Tailwind utility internals"]];

export function isRuntimeCustomProperty(name) {
  return (
    RUNTIME_CUSTOM_PROPERTIES.has(name) ||
    RUNTIME_PREFIXES.some(([prefix]) => name.startsWith(prefix))
  );
}

/** Generated CSS and the token CSS layer: where unread definitions matter. */
export function isTokenDefinitionFile(file) {
  return (
    /\.css$/u.test(file) &&
    (/(?:^|\/)[^/]+\.generated\.[^/]+$/u.test(file) ||
      file.startsWith("src/tokens/"))
  );
}

function isTestFile(file) {
  return file.includes("/__tests__/") || /\.(?:test|spec)\.[^.]+$/u.test(file);
}

function isCss(file) {
  return /\.(?:css|scss)$/u.test(file);
}

function lineNumberAt(source, index) {
  return source.slice(0, index).split(/\r?\n/).length;
}

function sourceLineAt(source, index) {
  const lineStart = source.lastIndexOf("\n", index - 1) + 1;
  const lineEnd = source.indexOf("\n", index);
  return source
    .slice(lineStart, lineEnd === -1 ? source.length : lineEnd)
    .trim();
}

/** Blank comments while keeping offsets, so line numbers stay correct. */
function blankComments(source, { css }) {
  const blank = (match) => match.replace(/[^\n]/gu, " ");
  const withoutBlocks = source.replace(/\/\*[\s\S]*?\*\//gu, blank);
  return css
    ? withoutBlocks
    : withoutBlocks.replace(/(?<![:"'`\\])\/\/[^\n]*/gu, blank);
}

function parseCss(file, source) {
  try {
    return postcss.parse(source, { from: file });
  } catch {
    return null;
  }
}

const VAR_USE = /var\(\s*(--[A-Za-z0-9_-]+)\s*(,)?/gu;
// Tailwind v4 shorthand: `bg-(--x)`, `w-(--x)`.
const TAILWIND_SHORTHAND_USE = /[a-z]-\((--[A-Za-z0-9_-]+)\)/gu;
const TS_DEFINITIONS = [
  // style={{ "--x": value }}, { ["--x"]: value }
  /["'`](--[A-Za-z0-9_-]+)["'`]\]?\s*:/gu,
  // Tailwind arbitrary property: [--x:value]
  /\[(--[A-Za-z0-9_-]+):/gu,
  // element.style.setProperty("--x", value)
  /setProperty\(\s*["'`](--[A-Za-z0-9_-]+)["'`]/gu,
  // next/font: variable: "--font-x"
  /\bvariable:\s*["'`](--[A-Za-z0-9_-]+)["'`]/gu,
  // CSS carried in a template string: `.x { --y: 1px; }`
  /(?<![\w(,-])(--[A-Za-z0-9_-]+)\s*:(?!:)/gu,
];

function isGeneratedFile(file) {
  return (
    /(?:^|\/)[^/]+\.generated\.[^/]+$/u.test(file) ||
    /(?:^|\/)generated\//u.test(file)
  );
}

/** Reads that must resolve: authored app/ and src/ files. */
function isCheckedReader(file) {
  return (
    (file.startsWith("app/") || file.startsWith("src/")) &&
    !isGeneratedFile(file)
  );
}

/**
 * Collect every custom property definition and every `var()` read.
 * Definitions come from all files (generated and token CSS included); reads
 * come from non-test files only, since test fixtures quote CSS as data.
 * Reads in generated output and config files still count as reads for the
 * unread report, but only authored app/src reads must resolve.
 */
export function collectCustomPropertyGraph(records) {
  /** @type {Map<string, { file: string, value: string }[]>} */
  const definitions = new Map();
  const uses = [];

  function define(name, file, value) {
    const list = definitions.get(name) ?? [];
    list.push({ file, value: value.trim() });
    definitions.set(name, list);
  }

  for (const { file, source } of records) {
    const css = isCss(file);
    const text = blankComments(source, { css });

    if (css) {
      const tree = parseCss(file, source);
      tree?.walkDecls((decl) => {
        if (decl.prop.startsWith("--")) define(decl.prop, file, decl.value);
      });
      tree?.walkAtRules("property", (rule) => {
        const name = rule.params.trim();
        if (name.startsWith("--")) define(name, file, "");
      });
    } else {
      for (const pattern of TS_DEFINITIONS) {
        for (const match of text.matchAll(pattern)) {
          define(match[1], file, "");
        }
      }
    }

    if (isTestFile(file)) continue;
    const patterns = css ? [VAR_USE] : [VAR_USE, TAILWIND_SHORTHAND_USE];
    for (const pattern of patterns) {
      for (const match of text.matchAll(pattern)) {
        const index = match.index ?? 0;
        uses.push({
          file,
          name: match[1],
          line: lineNumberAt(text, index),
          hasFallback: Boolean(match[2]),
          context: sourceLineAt(source, index),
        });
      }
    }
  }

  return { definitions, uses };
}

/** Reads of names with no definition anywhere, minus library runtime vars. */
export function findUndefinedCustomProperties(graph) {
  return graph.uses
    .filter(
      (use) =>
        isCheckedReader(use.file) &&
        !graph.definitions.has(use.name) &&
        !isRuntimeCustomProperty(use.name),
    )
    .sort(
      (a, b) =>
        a.name.localeCompare(b.name) ||
        a.file.localeCompare(b.file) ||
        a.line - b.line,
    );
}

/**
 * Names defined only in generated/token CSS that nothing reads through
 * `var()` or the Tailwind shorthand. Tailwind theme variables that only feed
 * utility classes show up here too; that is the point of the report.
 */
export function findUnreadTokenDefinitions(graph) {
  const read = new Set(graph.uses.map((use) => use.name));
  const unread = [];
  for (const [name, defs] of graph.definitions) {
    if (read.has(name)) continue;
    const tokenDefs = defs.filter((def) => isTokenDefinitionFile(def.file));
    if (tokenDefs.length === 0) continue;
    unread.push({ name, file: tokenDefs[0].file });
  }
  return unread.sort((a, b) => a.name.localeCompare(b.name));
}

// ---------------------------------------------------------------------------
// Blue gradients

const toOklch = converter("oklch");
const toHsl = converter("hsl");

/** Blue = a saturated colour whose OKLCH hue is 200–270 or HSL hue 200–260. */
export const BLUE_GRADIENT_POLICY = Object.freeze({
  minChroma: 0.04,
  oklchHue: [200, 270],
  hslHue: [200, 260],
});

export function isBlueColor(value) {
  const color = parse(value);
  if (!color || (color.alpha ?? 1) === 0) return false;
  const oklch = toOklch(color);
  if (!oklch || !(oklch.c >= BLUE_GRADIENT_POLICY.minChroma)) return false;
  // An achromatic colour has no hue; undefined compares false either way.
  const inRange = (hue, [low, high]) => hue >= low && hue <= high;
  return (
    inRange(oklch.h, BLUE_GRADIENT_POLICY.oklchHue) ||
    inRange(toHsl(color)?.h, BLUE_GRADIENT_POLICY.hslHue)
  );
}

function closingParen(text, open) {
  let depth = 0;
  for (let index = open; index < text.length; index++) {
    if (text[index] === "(") depth++;
    if (text[index] === ")" && --depth === 0) return index;
  }
  return -1;
}

const MAX_VARIANTS = 16;

/**
 * Expand `var()` references into concrete strings, one per combination of
 * definitions (capped). Unresolvable references fall back to the var()
 * fallback text, or drop out.
 */
export function expandCustomProperties(value, definitions, depth = 0) {
  const start = value.indexOf("var(");
  if (start === -1 || depth > 8) return [value];
  const end = closingParen(value, start + 3);
  if (end === -1) return [value];
  const inner = value.slice(start + 4, end);
  const comma = inner.indexOf(",");
  const name = (comma === -1 ? inner : inner.slice(0, comma)).trim();
  const fallback = comma === -1 ? "" : inner.slice(comma + 1).trim();
  const candidates = [
    ...new Set(
      (definitions.get(name) ?? [])
        .map((def) => def.value)
        .filter((text) => text.length > 0),
    ),
  ];
  if (candidates.length === 0) candidates.push(fallback);

  const results = [];
  for (const candidate of candidates) {
    for (const resolved of expandCustomProperties(
      candidate,
      definitions,
      depth + 1,
    )) {
      const next = value.slice(0, start) + resolved + value.slice(end + 1);
      results.push(...expandCustomProperties(next, definitions, depth + 1));
      if (results.length >= MAX_VARIANTS) return results.slice(0, MAX_VARIANTS);
    }
  }
  return results;
}

const COLOR_TOKEN =
  /#[0-9a-f]{3,8}\b|\b(?:rgba?|hsla?|oklch|oklab|lab|lch|hwb|color)\([^()]*\)|\b[a-z]{3,}\b/giu;
const GRADIENT_FUNCTION =
  /\b(?:repeating-)?(?:linear|radial|conic)-gradient\(/giu;
const TAILWIND_BLUE_FAMILIES = new Set(["blue", "sky", "indigo"]);

function blueStops(text, definitions) {
  const stops = new Set();
  for (const variant of expandCustomProperties(text, definitions)) {
    for (const match of variant.matchAll(COLOR_TOKEN)) {
      if (isBlueColor(match[0])) stops.add(match[0]);
    }
  }
  return [...stops];
}

function gradientsIn(text) {
  const gradients = [];
  for (const match of text.matchAll(GRADIENT_FUNCTION)) {
    const start = match.index ?? 0;
    const end = closingParen(text, start + match[0].length - 1);
    if (end !== -1)
      gradients.push({ index: start, text: text.slice(start, end + 1) });
  }
  return gradients;
}

function tailwindStopColor(token, definitions) {
  const arbitrary = /^\[(.+)\]$/u.exec(token);
  if (arbitrary) return arbitrary[1].replaceAll("_", " ");
  const family = token.split("-")[0];
  if (TAILWIND_BLUE_FAMILIES.has(family)) return "blue";
  for (const name of [`--color-${token}`, `--${token}`]) {
    if (definitions.has(name)) return `var(${name})`;
  }
  return null;
}

/**
 * Report every gradient with a blue colour stop. Masks are skipped: their
 * colours only set opacity. CSS is read declaration by declaration; TS/TSX is
 * scanned for gradient strings and Tailwind gradient utilities.
 */
export function findBlueGradients({ file, source }, definitions) {
  const findings = [];
  const add = (index, value, stops) => {
    const context = sourceLineAt(source, index);
    findings.push({
      file,
      line: lineNumberAt(source, index),
      name: "blue gradient",
      // The identity is the declaration alone: resolved stops change whenever
      // the token plumbing does, and that is not new drift.
      value: value.replace(/\s+/gu, " ").slice(0, 160),
      context,
      sample: `${context.slice(0, 200)} [${[...stops].sort().join(", ")}]`,
    });
  };

  if (isCss(file)) {
    const tree = parseCss(file, source);
    tree?.walkDecls((decl) => {
      if (/mask/iu.test(decl.prop)) return;
      for (const gradient of gradientsIn(decl.value)) {
        const stops = blueStops(gradient.text, definitions);
        if (stops.length === 0) continue;
        const offset = decl.source?.start?.offset ?? 0;
        add(offset, `${decl.prop}: ${gradient.text}`, stops);
      }
    });
    return findings;
  }

  const text = blankComments(source, { css: false });
  for (const gradient of gradientsIn(text)) {
    const before = text.slice(Math.max(0, gradient.index - 40), gradient.index);
    if (/mask[\w-]*["'`]?\s*:\s*["'`]?$/iu.test(before)) continue;
    const stops = blueStops(gradient.text, definitions);
    if (stops.length > 0) add(gradient.index, gradient.text, stops);
  }

  const utilities = /\bbg-(?:gradient-to|linear|radial|conic)\b/gu;
  for (const match of text.matchAll(utilities)) {
    const line = sourceLineAt(text, match.index ?? 0);
    const stops = [];
    for (const stop of line.matchAll(
      /(?<![\w-])(?:from|via|to)-((?:\[[^\]\s]+\])|[a-z]+(?:-[a-z0-9]+)*)/gu,
    )) {
      const color = tailwindStopColor(stop[1], definitions);
      if (color && blueStops(color, definitions).length > 0)
        stops.push(stop[0]);
    }
    if (stops.length > 0) add(match.index ?? 0, match[0], stops);
  }
  return findings.sort((a, b) => a.line - b.line);
}

// ---------------------------------------------------------------------------
// Literal typography and motion in CSS modules

const TYPOGRAPHY_PROPERTIES = new Set([
  "font-size",
  "line-height",
  "letter-spacing",
  "font-weight",
]);
const MOTION_PROPERTIES = new Set([
  "transition",
  "transition-duration",
  "transition-delay",
  "animation",
  "animation-duration",
  "animation-delay",
]);
const CSS_WIDE_KEYWORDS = new Set([
  "inherit",
  "initial",
  "unset",
  "revert",
  "revert-layer",
]);
const TIME_LITERAL = /(?<![\w.-])(\d*\.?\d+)(ms|s)\b/giu;

/** CSS modules outside the token layer and generated output. */
export function isLiteralScaleScope(file) {
  return (
    file.endsWith(".module.css") &&
    !file.startsWith("src/tokens/") &&
    !/\.generated\./u.test(file)
  );
}

function withoutVarCalls(value) {
  let text = value;
  for (
    let start = text.indexOf("var(");
    start !== -1;
    start = text.indexOf("var(")
  ) {
    const end = closingParen(text, start + 3);
    if (end === -1) break;
    text = `${text.slice(0, start)} ${text.slice(end + 1)}`;
  }
  return text;
}

/**
 * Typography: a font-size/line-height/letter-spacing/font-weight declaration
 * whose value reads no token. Motion: each non-zero time literal in a
 * transition/animation declaration (outside var() fallbacks).
 */
export function findLiteralScaleValues({ file, source }) {
  if (!isLiteralScaleScope(file)) return [];
  const tree = parseCss(file, source);
  if (!tree) return [];
  const findings = [];
  const add = (decl, name, value) => {
    const offset = decl.source?.start?.offset ?? 0;
    const context = sourceLineAt(source, offset);
    findings.push({
      file,
      line: decl.source?.start?.line ?? lineNumberAt(source, offset),
      name,
      value,
      context,
      sample: context.slice(0, 240),
    });
  };

  tree.walkDecls((decl) => {
    const prop = decl.prop.toLowerCase();
    const value = decl.value.trim();
    if (TYPOGRAPHY_PROPERTIES.has(prop)) {
      if (
        value.includes("var(") ||
        CSS_WIDE_KEYWORDS.has(value.toLowerCase())
      ) {
        return;
      }
      add(decl, "literal typography", `${prop}: ${value}`);
      return;
    }
    if (MOTION_PROPERTIES.has(prop)) {
      for (const match of withoutVarCalls(value).matchAll(TIME_LITERAL)) {
        if (Number(match[1]) === 0) continue;
        add(decl, "literal motion duration", `${prop}: ${match[0]}`);
      }
    }
  });
  return findings;
}

// ---------------------------------------------------------------------------
// The scales in CSS modules: spacing on the 4px grid, radius from the radius
// tokens, media queries on the three breakpoints

const SPACING_PROPERTY = /^(?:gap|row-gap|column-gap|padding|margin)(?:-|$)/u;
const SPACING_LITERAL = /(?<![\w.#-])(-?\d*\.?\d+)(px|rem)(?![\w-])/giu;
const RADIUS_PROPERTY = /^border(?:-[a-z]+)*-radius$/u;
const RADIUS_TOKEN = /^var\(\s*--radius-[A-Za-z0-9_-]+\s*\)$/u;
const RADIUS_ALLOWED = new Set(["0", "50%", "/", ...CSS_WIDE_KEYWORDS]);
/** The three breakpoints, as the edge each side of a query names. */
const BREAKPOINTS = [640, 1024, 1280];
const MIN_WIDTHS = new Set(BREAKPOINTS);
const MAX_WIDTHS = new Set(BREAKPOINTS.map((width) => width - 1));

function finding(file, source, node, name, value) {
  const offset = node.source?.start?.offset ?? 0;
  const context = sourceLineAt(source, offset);
  return {
    file,
    line: node.source?.start?.line ?? lineNumberAt(source, offset),
    name,
    value,
    context,
    sample: context.slice(0, 240),
  };
}

/** Top-level space-separated parts of a value, keeping function calls whole. */
function valueParts(value) {
  const parts = [];
  let depth = 0;
  let current = "";
  for (const char of value) {
    if (char === "(") depth++;
    if (char === ")") depth--;
    if (depth === 0 && /\s/u.test(char)) {
      if (current) parts.push(current);
      current = "";
      continue;
    }
    if (depth === 0 && char === "/") {
      if (current) parts.push(current);
      parts.push("/");
      current = "";
      continue;
    }
    current += char;
  }
  if (current) parts.push(current);
  return parts;
}

/**
 * Every width feature in a media query, as the smallest width it admits
 * (`min`) or the largest (`max`). `(min-width: 640px)` and `(width >= 640px)`
 * are both min 640; `(width < 640px)` is max 639. Anything that is not a px
 * length comes back with `px: null` so the check can name it.
 */
function mediaWidths(params) {
  const widths = [];
  const length = String.raw`(-?\d*\.?\d+)([a-z]*)`;
  const legacy = new RegExp(
    String.raw`\(\s*(min|max)-width\s*:\s*${length}\s*\)`,
    "giu",
  );
  for (const match of params.matchAll(legacy)) {
    widths.push({
      text: match[0],
      side: match[1].toLowerCase(),
      px: match[3].toLowerCase() === "px" ? Number(match[2]) : null,
    });
  }
  const range = new RegExp(
    String.raw`(?<![\w-])width\s*(<=|>=|<|>)\s*${length}|${length}\s*(<=|>=|<|>)\s*width(?![\w-])`,
    "giu",
  );
  for (const match of params.matchAll(range)) {
    // `640px <= width` reads as `width >= 640px`.
    const flip = { "<": ">", ">": "<", "<=": ">=", ">=": "<=" };
    const op = match[1] ?? flip[match[6]];
    const amount = Number(match[2] ?? match[4]);
    const unit = (match[3] ?? match[5]).toLowerCase();
    const px = unit === "px" ? amount : null;
    if (op.startsWith(">")) {
      widths.push({
        text: `(${match[0]})`,
        side: "min",
        px: op === ">" && px !== null ? px + 1 : px,
      });
    } else {
      widths.push({
        text: `(${match[0]})`,
        side: "max",
        px: op === "<" && px !== null ? px - 1 : px,
      });
    }
  }
  return widths;
}

/**
 * Spacing: a px or rem length in a gap, padding or margin declaration other
 * than 0 or a 1px hairline. var() reads drop out first, so
 * calc(var(--spacing) * n) and the page tokens pass; %, auto, unitless calc()
 * factors and em (space that scales with its own type, like a superscript's
 * offset) pass.
 *
 * Radius: a border radius that is not a --radius-* token, 0, 50% or a
 * CSS-wide keyword, part by part.
 *
 * Breakpoints: a media query width other than min-width 640/1024/1280 or
 * max-width 639/1023/1279 (px). Media features that are not widths pass.
 */
export function findOffScaleValues({ file, source }) {
  if (!isLiteralScaleScope(file)) return [];
  const tree = parseCss(file, source);
  if (!tree) return [];
  const findings = [];

  tree.walkDecls((decl) => {
    const prop = decl.prop.toLowerCase();
    if (prop.startsWith("--")) return;
    if (SPACING_PROPERTY.test(prop)) {
      for (const match of withoutVarCalls(decl.value).matchAll(
        SPACING_LITERAL,
      )) {
        const amount = Math.abs(Number(match[1]));
        if (amount === 0 || (amount === 1 && match[2].toLowerCase() === "px")) {
          continue;
        }
        findings.push(
          finding(
            file,
            source,
            decl,
            "literal spacing",
            `${prop}: ${match[0]}`,
          ),
        );
      }
      return;
    }
    if (RADIUS_PROPERTY.test(prop)) {
      for (const part of valueParts(decl.value.trim())) {
        if (RADIUS_TOKEN.test(part) || RADIUS_ALLOWED.has(part.toLowerCase())) {
          continue;
        }
        findings.push(
          finding(file, source, decl, "literal radius", `${prop}: ${part}`),
        );
      }
    }
  });

  tree.walkAtRules("media", (rule) => {
    for (const width of mediaWidths(rule.params)) {
      const allowed =
        width.px !== null &&
        (width.side === "min" ? MIN_WIDTHS : MAX_WIDTHS).has(width.px);
      if (allowed) continue;
      findings.push(
        finding(
          file,
          source,
          rule,
          "off-scale breakpoint",
          `@media ${width.text.replace(/\s+/gu, " ")}`,
        ),
      );
    }
  });

  return findings.sort((a, b) => a.line - b.line);
}

// ---------------------------------------------------------------------------
// The page frame: pattern CSS reads lengths from tokens, and no CSS keeps a
// fallback on a var() read

const FRAME_PROPERTY =
  /^(?:padding|margin|inset|top|left|right|bottom|gap|row-gap|column-gap|width|min-width|max-width|grid-template-columns)(?:-|$)/u;
const LENGTH_LITERAL =
  /(?<![\w.#-])(-?\d*\.?\d+)(px|rem|em|vw|vh|dvh|svh|ch)(?![\w-])/giu;

/** The Library's layout and pattern CSS: src/components/patterns/**. */
export function isPatternCss(file) {
  return (
    file.startsWith("src/components/patterns/") && file.endsWith(".module.css")
  );
}

/**
 * A length written by hand in a pattern's padding, margin, gap, inset,
 * offsets, widths or grid columns. var() reads are dropped first, so tokens
 * and calc() over tokens pass. 0, a 1px hairline, %, auto and fr pass.
 */
export function findPatternFrameLiterals({ file, source }) {
  if (!isPatternCss(file)) return [];
  const tree = parseCss(file, source);
  if (!tree) return [];
  const findings = [];
  tree.walkDecls((decl) => {
    const prop = decl.prop.toLowerCase();
    if (!FRAME_PROPERTY.test(prop)) return;
    for (const match of withoutVarCalls(decl.value).matchAll(LENGTH_LITERAL)) {
      const amount = Math.abs(Number(match[1]));
      if (amount === 0 || (amount === 1 && match[2].toLowerCase() === "px")) {
        continue;
      }
      const offset = decl.source?.start?.offset ?? 0;
      const context = sourceLineAt(source, offset);
      findings.push({
        file,
        line: decl.source?.start?.line ?? lineNumberAt(source, offset),
        name: "literal frame length",
        value: `${prop}: ${match[0]}`,
        context,
        sample: context.slice(0, 240),
      });
    }
  });
  return findings;
}

/** CSS modules and the component foundation: where a fallback is drift. */
export function isFallbackScope(file) {
  return (
    file === "src/styles/component-foundation.css" ||
    (file.endsWith(".module.css") && !isGeneratedFile(file))
  );
}

/**
 * Every `var(--x, fallback)` read. A token is defined in foundations.css, so
 * its fallback only hides a broken read.
 */
export function findVarFallbacks({ file, source }) {
  if (!isFallbackScope(file)) return [];
  const text = blankComments(source, { css: true });
  const findings = [];
  for (const match of text.matchAll(VAR_USE)) {
    if (!match[2]) continue;
    const index = match.index ?? 0;
    const end = closingParen(text, index + 3);
    const read = text
      .slice(index, end === -1 ? index + match[0].length : end + 1)
      .replace(/\s+/gu, " ");
    const context = sourceLineAt(source, index);
    findings.push({
      file,
      line: lineNumberAt(text, index),
      name: "var fallback",
      value: read,
      context,
      sample: context.slice(0, 240),
    });
  }
  return findings;
}

function insideHoverMedia(node) {
  for (let parent = node.parent; parent; parent = parent.parent) {
    if (
      parent.type === "atrule" &&
      parent.name === "media" &&
      /\bhover\s*:\s*hover\b/u.test(parent.params)
    ) {
      return true;
    }
  }
  return false;
}

/**
 * A `:hover` rule outside `@media (hover: hover)`. On touch, `:hover` latches
 * after a tap and reads as a stuck selected state. Tailwind 4's `hover:`
 * already compiles under that query, so only stylesheets are read.
 */
export function findUngatedHover({ file, source }) {
  if (!file.endsWith(".css") || isGeneratedFile(file)) return [];
  const root = parseCss(file, source);
  if (!root) return [];
  const findings = [];
  root.walkRules((rule) => {
    if (!rule.selector.includes(":hover") || insideHoverMedia(rule)) return;
    const line = rule.source?.start?.line ?? 1;
    const context = rule.selector.replace(/\s+/gu, " ").trim();
    findings.push({
      file,
      line,
      name: "hover outside hover media",
      value: context,
      context,
      sample: context.slice(0, 240),
    });
  });
  return findings;
}

const CARD_RADIUS =
  /var\(--radius-(?:card|menu|well)\)|\b(?:1[0-9]|2[0-9])px\b|1\.5rem/u;

/**
 * A card drawn as a white plane on a 1px line. Cards rise on the card shadow;
 * a line is for structure (dividers, rows, inputs, selected edges).
 */
export function findCardsOnALine({ file, source }) {
  if (!file.endsWith(".css") || isGeneratedFile(file)) return [];
  const root = parseCss(file, source);
  if (!root) return [];
  const findings = [];
  root.walkRules((rule) => {
    let lined = null;
    let card = false;
    let curved = false;
    rule.each((node) => {
      if (node.type !== "decl") return;
      if (
        node.prop === "border" &&
        /solid\s+var\(--color-line(?:-strong)?\)/u.test(node.value)
      ) {
        lined = node;
      }
      if (
        /^background(?:-color)?$/u.test(node.prop) &&
        node.value.includes("--color-card")
      ) {
        card = true;
      }
      if (node.prop === "border-radius" && CARD_RADIUS.test(node.value)) {
        curved = true;
      }
    });
    // An input keeps its line: its boundary is the affordance.
    if (
      !lined ||
      !card ||
      !curved ||
      /field|input|search/iu.test(rule.selector)
    ) {
      return;
    }
    const context = rule.selector.replace(/\s+/gu, " ").trim();
    findings.push({
      file,
      line: lined.source?.start?.line ?? 1,
      name: "card on a line",
      value: context,
      context,
      sample: context.slice(0, 240),
    });
  });
  return findings;
}

const RING_SHADOW = /var\(--shadow-(?:card|card-hover|float)\)/u;

/** The selector a state rule styles: `.run:hover` and `.a[aria-pressed]` style `.run` and `.a`. */
function stateless(selector) {
  return selector
    .replace(
      /:(?:hover|focus-visible|focus-within|focus|active)(?![\w-])/gu,
      "",
    )
    .replace(/\[[^\]]*\]/gu, "")
    .replace(/\s+/gu, " ")
    .trim();
}

/**
 * A surface whose edge is only a box-shadow ring. Forced-colors mode drops
 * every box-shadow, so the surface loses its edge unless a border, even a
 * transparent one, sits under the ring (DESIGN.md rule 2).
 */
export function findRingsWithoutEdge({ file, source }) {
  if (!file.endsWith(".css") || isGeneratedFile(file)) return [];
  const root = parseCss(file, source);
  if (!root) return [];
  const bordered = new Set();
  const ringed = [];
  root.walkRules((rule) => {
    let ring = null;
    let border = false;
    rule.each((node) => {
      if (node.type !== "decl") return;
      if (node.prop === "box-shadow" && RING_SHADOW.test(node.value))
        ring = node;
      if (
        /^border(?:-width|-style)?$/u.test(node.prop) &&
        !/^(?:0|none)$/u.test(node.value.trim())
      )
        border = true;
    });
    for (const selector of rule.selectors ?? [rule.selector]) {
      if (border) bordered.add(stateless(selector));
    }
    if (ring && !border) ringed.push({ rule, ring });
  });
  const findings = [];
  for (const { rule, ring } of ringed) {
    const selectors = rule.selectors ?? [rule.selector];
    // `.shell .toggle` is covered when `.toggle` itself carries the edge.
    const covered = (selector) => {
      const plain = stateless(selector);
      return (
        bordered.has(plain) || bordered.has(plain.split(/[\s>+~]+/u).pop())
      );
    };
    if (selectors.every(covered)) continue;
    const context = rule.selector.replace(/\s+/gu, " ").trim();
    findings.push({
      file,
      line: ring.source?.start?.line ?? 1,
      name: "ring without an edge",
      value: context,
      context,
      sample: context.slice(0, 240),
    });
  }
  return findings;
}

/**
 * A rule that sets the display face without its spacing. The body sets
 * tabular figures for columns of numbers, and Cal Sans's tabular feature
 * widens its word space fourfold (2px to 7.8px at 13px): "Community   Puzzle".
 * Its own space, drawn for 32px, runs small names together: "MakeaHolidayCard!".
 * (DESIGN.md rule 7)
 */
export function findDisplayWithoutSpacing({ file, source }) {
  if (!file.endsWith(".css") || isGeneratedFile(file)) return [];
  const root = parseCss(file, source);
  if (!root) return [];
  const findings = [];
  root.walkRules((rule) => {
    let face = null;
    let figures = false;
    let spacing = false;
    rule.each((node) => {
      if (node.type !== "decl") return;
      if (
        node.prop === "font-family" &&
        /^var\(--font-display\)/u.test(node.value.trim())
      )
        face = node;
      if (
        node.prop === "font-variant-numeric" &&
        node.value.trim() === "normal"
      )
        figures = true;
      if (
        node.prop === "word-spacing" &&
        node.value.includes("--word-spacing-display")
      )
        spacing = true;
    });
    if (!face || (figures && spacing)) return;
    const context = rule.selector.replace(/\s+/gu, " ").trim();
    findings.push({
      file,
      line: face.source?.start?.line ?? 1,
      name: "display face without its spacing",
      value: context,
      context,
      sample: context.slice(0, 240),
    });
  });
  return findings;
}

export const UI_TOKEN_FINDING_NAMES = [
  "blue gradient",
  "literal typography",
  "literal motion duration",
  "literal frame length",
  "literal spacing",
  "literal radius",
  "off-scale breakpoint",
  "var fallback",
  "hover outside hover media",
  "card on a line",
  "ring without an edge",
  "display face without its spacing",
];

/** The fix each ratcheted token finding names when it fails --check. */
export const UI_TOKEN_FINDING_FIXES = {
  "display face without its spacing":
    "next to font-family: var(--font-display) add font-variant-numeric: normal and word-spacing: var(--word-spacing-display); tabular figures widen Cal Sans's word space fourfold and its own space runs names together below 32px",
  "ring without an edge":
    "put border: 1px solid transparent on the element under its shadow ring; forced-colors mode drops box-shadow and keeps the border",
  "hover outside hover media":
    "wrap the :hover rule in @media (hover: hover), so a tap on touch does not leave it stuck",
  "card on a line":
    "a card rises on the card shadow: border: 1px solid transparent; box-shadow: var(--shadow-card). Keep a line only for dividers, rows, inputs and selected edges",
  "literal spacing":
    "Use calc(var(--spacing) * n): the 4px grid (0 and a 1px hairline stay literal; a page frame reads --page-gutter, --page-section and the other --page-* tokens)",
  "literal radius":
    "use a radius token: var(--radius-tag) 4px, var(--radius-control) 6px, var(--radius-well) 8px, var(--radius-menu) or var(--radius-card) 10px, var(--radius-pill); 50% for a circle, 0 or inherit",
  "off-scale breakpoint":
    "Use one of the three breakpoints: 640, 1024, 1280. Write (min-width: 640px | 1024px | 1280px) or (max-width: 639px | 1023px | 1279px)",
  "literal motion duration":
    "use a duration token: var(--duration-micro), var(--duration-snap), var(--duration-settle), var(--duration-exit) or a --duration-stagger-* step (0s and 0ms stay literal)",
  "literal frame length":
    "use a --page-*, --size-*, --spacing step (calc(var(--spacing) * n)) or --container-* token from src/styles/foundations.css",
  "var fallback":
    "drop the fallback; the token is defined in foundations.css (a local property gets its default where it is set)",
};
