#!/usr/bin/env node
/* global console, process */
/**
 * The token sources are the one list of values; the pen.dev Library's
 * variables are written from them. This resolves every Library variable that
 * has a code token behind it (the Instrument scope, day and night), and
 * writes:
 *
 *   output/design-system/pen-variables.json   name -> { type, value } for SetVariables
 *   output/design-system/pen-variables.apply.js  the pencil `execute` input that
 *       merges them, drops the retired looks (lake, console, buffalo) and keeps
 *       light/dark, so the Library renders in one look
 *
 * The .pen file is encrypted and only the pencil MCP can write it, so an agent
 * runs the apply file through `execute`; this script never touches the .pen.
 * `--current <file>` takes a GetVariables() dump and prints each value that
 * the apply would change, and each Library variable no token is behind.
 *
 *   node scripts/tokens-to-pen.mjs [--current pen-now.json]
 */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const WEB_ROOT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  "..",
);
const SOURCE_DIR = path.join(WEB_ROOT, "src/tokens/source");
const OUT_DIR = path.resolve(WEB_ROOT, "../../output/design-system");
const SOURCES = ["color", "scale", "roles", "semantic", "instrument"];
const NIGHT = "theme.night";

/**
 * Library variable -> the token it is written from. Colours take the
 * token's night value for `mode: dark`; everything else has one value.
 * A Library variable missing here is not from code yet: `--current` lists
 * them, and each one is either given a token or decided in an Explore frame.
 */
export const PEN_FROM_TOKEN = {
  // Surfaces
  "surface-ground": "role.instrument.surface.ground",
  "surface-plate": "role.instrument.surface.plate",
  "surface-raised": "role.instrument.surface.raised",
  "surface-secondary": "role.instrument.surface.sunk",
  "surface-hover": "role.instrument.surface.sunk",
  "surface-pressed": "instrument.sunk2",
  "surface-overlay": "role.instrument.surface.overlay",
  "surface-inverse": "role.instrument.surface.inverse",
  // Ink
  "ink-primary": "role.instrument.ink.primary",
  "ink-secondary": "role.instrument.ink.secondary",
  "ink-tertiary": "role.instrument.ink.tertiary",
  "ink-inverse": "role.instrument.ink.inverse",
  "ink-on-accent": "role.instrument.ink.onAccent",
  // Accent
  "accent-fill": "role.instrument.accent.fill",
  "accent-fill-hover": "role.instrument.accent.fill",
  "accent-fill-pressed": "role.instrument.accent.fillPressed",
  "accent-ink": "role.instrument.accent.ink",
  "accent-soft": "instrument.blue-soft",
  "accent-mark": "role.instrument.accent.mark",
  "focus-ring": "role.instrument.focus.ring",
  // Status
  "status-live": "role.instrument.status.live.ink",
  "status-caution": "role.instrument.status.caution.ink",
  "status-failing": "role.instrument.status.failing.ink",
  // Edges and shade
  edge: "instrument.plate-edge",
  "edge-hover": "instrument.edge",
  "edge-input": "instrument.edge",
  scrim: "instrument.scrim",
  // Geometry
  "radius-mark": "instrumentScale.r-micro",
  "radius-small": "instrumentScale.r-inner",
  "radius-control": "instrumentScale.r-control",
  "radius-card": "instrumentScale.r-plate",
  "radius-plate": "instrumentScale.r-plate",
  "radius-round": "radius.full",
  "size-control": "semantic.bp-control-height",
  "size-control-sm": "semantic.bp-control-height-sm",
  "size-control-lg": "semantic.bp-control-height-lg",
  "size-row": "instrumentScale.row",
  // Space
  "space-2": "space.0-5",
  "space-4": "space.1",
  "space-8": "space.2",
  "space-12": "space.3",
  "space-16": "space.4",
  "space-24": "space.6",
  "space-32": "space.8",
  "space-48": "space.12",
  "space-64": "space.16",
  // Motion
  "motion-quick": "instrumentScale.quick",
  "motion-move": "role.motion.motion.move",
  "motion-expressive": "role.motion.motion.expressive",
  "press-scale": "instrumentScale.press",
  "ease-enter": "instrumentScale.ease",
  "ease-exit": "role.motion.ease.exit",
  "ease-move": "role.motion.ease.move",
};

/** Every token in the sources by dotted path. Semantic tokens are keyed by
 * their own name under `semantic.` so they can be named without their group. */
export function loadTokens(sourceDir = SOURCE_DIR) {
  const tokens = new Map();
  for (const name of SOURCES) {
    const source = JSON.parse(
      readFileSync(path.join(sourceDir, `${name}.tokens.json`), "utf8"),
    );
    walk(source, [], (keys, token) => {
      tokens.set(keys.join("."), token);
      if (name === "semantic") tokens.set(`semantic.${keys.at(-1)}`, token);
    });
  }
  return tokens;
}

function walk(node, keys, visit) {
  if (Object(node) !== node) return;
  if (Object.hasOwn(node, "$value")) {
    visit(keys, node);
    return;
  }
  for (const [key, child] of Object.entries(node ?? {})) {
    if (!key.startsWith("$")) walk(child, [...keys, key], visit);
  }
}

const REF = /^\{(.+)\}$/;

/** A token's value with references followed; `mode` reads its night value
 * where the token or a token it points at declares one. */
export function resolve(tokens, dotted, mode = null, seen = new Set()) {
  if (seen.has(dotted)) throw new Error(`Reference loop at ${dotted}`);
  seen.add(dotted);
  const token = tokens.get(dotted);
  if (!token) throw new Error(`No token ${dotted}`);
  const own = mode ? token.$extensions?.["buffalo.modes"]?.[mode] : undefined;
  const value = own ?? token.$value;
  const ref = REF.exec(String(value));
  return ref ? resolve(tokens, ref[1], mode, seen) : value;
}

/** A CSS colour as the #RRGGBB or #RRGGBBAA pen.dev takes. */
export function penColor(value) {
  const text = String(value).trim();
  const hex = /^#([0-9a-f]{3,8})$/i.exec(text);
  if (hex) {
    const digits =
      hex[1].length <= 4 ? [...hex[1]].map((c) => c + c).join("") : hex[1];
    return `#${digits.toUpperCase()}`.replace(/^(#[0-9A-F]{6})FF$/, "$1");
  }
  const rgb =
    /^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)(?:\s*[/,]\s*([\d.]+)(%?))?\s*\)$/i.exec(
      text,
    );
  if (!rgb) throw new Error(`Not a colour pen.dev can take: ${text}`);
  const [r, g, b] = rgb.slice(1, 4).map(Number);
  const alpha =
    rgb[4] === undefined ? 1 : rgb[5] ? Number(rgb[4]) / 100 : Number(rgb[4]);
  const byte = (n) => Math.round(n).toString(16).padStart(2, "0").toUpperCase();
  return `#${byte(r)}${byte(g)}${byte(b)}${alpha < 1 ? byte(alpha * 255) : ""}`;
}

/** "12px" -> 12, "150ms" -> 150, "0.96" -> 0.96. */
export function penNumber(value) {
  const number = Number.parseFloat(String(value));
  if (!Number.isFinite(number)) throw new Error(`Not a number: ${value}`);
  return number;
}

/** The SetVariables payload for every mapped Library variable. */
export function penVariables(tokens, currentTypes = {}) {
  const out = {};
  for (const [name, dotted] of Object.entries(PEN_FROM_TOKEN)) {
    const day = resolve(tokens, dotted);
    const type = currentTypes[name] ?? guessType(day);
    if (type === "color") {
      const night = resolve(tokens, dotted, NIGHT);
      out[name] = {
        type,
        value: [
          { value: penColor(day), theme: { mode: "light" } },
          { value: penColor(night), theme: { mode: "dark" } },
        ],
      };
    } else if (type === "number") {
      out[name] = { type, value: penNumber(day) };
    } else {
      out[name] = { type, value: String(day) };
    }
  }
  return out;
}

function guessType(value) {
  const text = String(value);
  if (/^(#|rgb)/i.test(text)) return "color";
  if (/^-?[\d.]+(px|ms|rem)?$/.test(text)) return "number";
  return "string";
}

/** What applying would change in a GetVariables() dump, and which Library
 * variables have no token behind them. */
export function penDiff(current, next) {
  const changes = [];
  for (const [name, variable] of Object.entries(next)) {
    const before = current[name];
    const was = before ? describe(before.value) : "(missing)";
    const now = describe(variable.value);
    if (was !== now) changes.push({ name, was, now });
  }
  const unmapped = Object.keys(current)
    .filter((name) => !(name in next))
    .sort();
  return { changes, unmapped };
}

function describe(value) {
  if (!Array.isArray(value)) return JSON.stringify(value);
  const light = value.find(
    (entry) => lookOf(entry) !== "retired" && entry.theme?.mode !== "dark",
  );
  const dark = value.find(
    (entry) => lookOf(entry) !== "retired" && entry.theme?.mode === "dark",
  );
  return `${light?.value ?? "-"} / ${dark?.value ?? "-"}`;
}

function lookOf(entry) {
  const look = entry.theme?.look;
  return look === undefined || look === "instrument" ? "kept" : "retired";
}

/** The pencil `execute` input: merge the mapped variables, then rewrite every
 * themed variable to its instrument (or look-less) entries without the look
 * key, so `look` stops being an axis. */
export function applyScript(variables) {
  // A block, so a second run in the same pencil session can redeclare `next`.
  return [
    "{",
    `const next=${JSON.stringify(variables)};`,
    "const all=GetVariables().variables;",
    "const out={};",
    "for (const [name, v] of Object.entries(all)) {",
    "  if (next[name]) { out[name]=next[name]; continue; }",
    "  if (!Array.isArray(v.value)) { out[name]=v; continue; }",
    "  const instrument=v.value.filter(e=>!e.theme||e.theme.look===undefined||e.theme.look==='instrument');",
    "  const kept=instrument.length?instrument:v.value.slice(0,1);",
    "  const value=kept.map(e=>{ const t={...(e.theme||{})}; delete t.look; return Object.keys(t).length?{value:e.value,theme:t}:{value:e.value}; });",
    "  out[name]={type:v.type, value: value.length===1&&!value[0].theme ? value[0].value : value};",
    "}",
    "for (const name of Object.keys(next)) if (!out[name]) out[name]=next[name];",
    "SetVariables(out,true);",
    "const after=GetVariables();",
    "Print('variables', Object.keys(after.variables).length, 'themes', JSON.stringify(after.themes));",
    "}",
  ].join("\n");
}

const isMain = process.argv[1] === fileURLToPath(import.meta.url);
if (isMain) {
  const args = process.argv.slice(2);
  const currentAt = args.indexOf("--current");
  const current =
    currentAt >= 0
      ? JSON.parse(readFileSync(args[currentAt + 1], "utf8"))
      : null;
  const currentVariables = current?.variables ?? current ?? {};
  const types = Object.fromEntries(
    Object.entries(currentVariables).map(([name, v]) => [name, v.type]),
  );
  const variables = penVariables(loadTokens(), types);
  mkdirSync(OUT_DIR, { recursive: true });
  writeFileSync(
    path.join(OUT_DIR, "pen-variables.json"),
    `${JSON.stringify(variables, null, 2)}\n`,
  );
  writeFileSync(
    path.join(OUT_DIR, "pen-variables.apply.js"),
    `${applyScript(variables)}\n`,
  );
  console.log(
    `${Object.keys(variables).length} Library variables written from tokens -> output/design-system/pen-variables.json`,
  );
  if (current) {
    const { changes, unmapped } = penDiff(currentVariables, variables);
    console.log(`\n${changes.length} values the apply changes (light / dark):`);
    for (const change of changes) {
      console.log(`  ${change.name}: ${change.was} -> ${change.now}`);
    }
    console.log(
      `\n${unmapped.length} Library variables with no token behind them yet:\n  ${unmapped.join(", ")}`,
    );
  }
}
