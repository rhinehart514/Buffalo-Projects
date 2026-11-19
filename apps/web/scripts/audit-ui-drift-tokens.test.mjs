import assert from "node:assert/strict";
import { test } from "node:test";

import {
  collectCustomPropertyGraph,
  expandCustomProperties,
  findBlueGradients,
  findLiteralScaleValues,
  findUndefinedCustomProperties,
  findUnreadTokenDefinitions,
  isBlueColor,
} from "./audit-ui-drift-tokens.mjs";

const graphOf = (files) =>
  collectCustomPropertyGraph(
    Object.entries(files).map(([file, source]) => ({ file, source })),
  );

test("var() reads resolve against CSS, inline styles, setProperty and next/font", () => {
  const graph = graphOf({
    "src/styles/tokens.generated.css": ":root { --bp-radius: 24px; }",
    "src/fonts/inter.ts":
      'export const inter = Inter({ variable: "--font-inter" });',
    "app/Row.tsx": [
      'export const row = <div style={{ "--row-index": 2 }} className="w-(--row-width) [--row-width:4px]" />;',
      'node.style.setProperty("--drag-x", "1px");',
      "const css = `.x { --gf-ease: ease; transition: opacity .2s var(--gf-ease); }`;",
    ].join("\n"),
    "app/Row.module.css": [
      ".a { border-radius: var(--bp-radius); font-family: var(--font-inter); }",
      ".b { translate: var(--drag-x); order: var(--row-index); }",
      ".c { opacity: var(--fade, 1); width: var(--anchor-width); }",
      "/* var(--in-a-comment) */",
    ].join("\n"),
  });
  const undefinedUses = findUndefinedCustomProperties(graph);
  assert.deepEqual(
    undefinedUses.map(({ name, line, hasFallback }) => ({
      name,
      line,
      hasFallback,
    })),
    [{ name: "--fade", line: 3, hasFallback: true }],
  );
});

test("reads in generated output, config and tests do not have to resolve", () => {
  const graph = graphOf({
    "src/adapters/mcp/generated/card-html.ts":
      "const css = 'color: var(--host-text)';",
    "tailwind.config.ts":
      'export default { colors: { pen: "var(--pen-bg)" } };',
    "src/thing.test.ts": "expect(css).toContain('var(--missing)');",
  });
  assert.deepEqual(findUndefinedCustomProperties(graph), []);
});

test("unread token definitions count only generated and token CSS", () => {
  const graph = graphOf({
    "src/styles/tokens.generated.css":
      ":root { --bp-text: #111; --bp-unread: 1px; --bp-alias: var(--bp-text); }",
    "src/tokens/folderSurfaces.css": ".gf-root { --folder-unused: 0; }",
    "app/page.module.css": ".a { --local-unused: 1; color: var(--bp-alias); }",
    "tailwind.config.ts": 'export default { x: "var(--bp-config-read)" };',
    "src/styles/theme.generated.css": "@theme { --bp-config-read: 2px; }",
  });
  assert.deepEqual(
    findUnreadTokenDefinitions(graph).map(({ name }) => name),
    ["--bp-unread", "--folder-unused"],
  );
});

test("blue means a saturated OKLCH 200-270 or HSL 200-260 hue", () => {
  for (const blue of [
    "#1e5be6",
    "blue",
    "hsl(222 80% 51%)",
    "oklch(0.6 0.15 250)",
    "#51abf6",
  ]) {
    assert.equal(isBlueColor(blue), true, blue);
  }
  for (const other of [
    "#f3f3f4",
    "#141416",
    "white",
    "transparent",
    "rgba(30, 91, 230, 0)",
    "#ad2f26",
    "#2f9e44",
    "rebeccapurple",
    "bottom",
  ]) {
    assert.equal(isBlueColor(other), false, other);
  }
});

test("var() expansion follows aliases and every scoped definition", () => {
  const { definitions } = graphOf({
    "src/styles/tokens.generated.css":
      ":root { --lake: 222 80% 51%; --signal: hsl(var(--lake)); }\n.dark { --signal: #ffffff; }",
  });
  assert.deepEqual(
    expandCustomProperties(
      "linear-gradient(var(--signal), var(--none, red))",
      definitions,
    ).sort(),
    ["linear-gradient(#ffffff, red)", "linear-gradient(hsl(222 80% 51%), red)"],
  );
});

test("blue gradients fail through tokens, literals and Tailwind; masks and neutral gradients pass", () => {
  const { definitions } = graphOf({
    "src/styles/tokens.generated.css":
      ":root { --lake: 222 80% 51%; --signal: hsl(var(--lake)); --plate: #fafafa; --color-brand: var(--signal); }",
  });
  const css = findBlueGradients(
    {
      file: "app/a.module.css",
      source: [
        ".ring { background: conic-gradient(var(--signal) 40%, transparent 0); }",
        ".hero { background-image: linear-gradient(180deg, #4c8dff, #fff); }",
        ".fade { mask-image: linear-gradient(to bottom, #1e5be6, transparent); }",
        ".plate { background: linear-gradient(var(--plate), #e3e3e6); }",
        ":root { --sheen: radial-gradient(circle, rgba(255, 255, 255, 0.4), transparent); }",
      ].join("\n"),
    },
    definitions,
  );
  assert.deepEqual(
    css.map(({ line }) => line),
    [1, 2],
  );
  assert.match(css[0].sample, /hsl\(222 80% 51%\)/u);

  const tsx = findBlueGradients(
    {
      file: "app/b.tsx",
      source: [
        'const a = <div className="bg-gradient-to-t from-brand to-transparent" />;',
        'const b = <div className="bg-linear-to-r from-sky-400 to-white" />;',
        'const c = <div className="bg-gradient-to-t from-foreground to-transparent" />;',
        "const d = { backgroundImage: `linear-gradient(to bottom, transparent 25%, #1e5be6)` };",
        'const e = { maskImage: "linear-gradient(#1e5be6, transparent)" };',
      ].join("\n"),
    },
    definitions,
  );
  assert.deepEqual(
    tsx.map(({ line }) => line),
    [1, 2, 4],
  );
});

test("literal typography and motion are counted only in CSS modules outside tokens", () => {
  const source = [
    ".a {",
    "  font-size: 14px;",
    "  line-height: var(--fi-lh-body);",
    "  letter-spacing: -0.02em;",
    "  font-weight: inherit;",
    "  transition: opacity 120ms ease, transform var(--fi-quick, 150ms) ease;",
    "  animation: rise 0.3s ease 0ms both;",
    "  transition-delay: 0s;",
    "}",
  ].join("\n");
  const findings = findLiteralScaleValues({ file: "app/a.module.css", source });
  assert.deepEqual(
    findings.map(({ name, value, line }) => ({ name, value, line })),
    [
      { name: "literal typography", value: "font-size: 14px", line: 2 },
      { name: "literal typography", value: "letter-spacing: -0.02em", line: 4 },
      { name: "literal motion duration", value: "transition: 120ms", line: 6 },
      { name: "literal motion duration", value: "animation: 0.3s", line: 7 },
    ],
  );
  for (const file of [
    "src/styles/globals.css",
    "src/tokens/folderSurfaces.css",
    "src/styles/a.generated.module.css",
  ]) {
    assert.deepEqual(findLiteralScaleValues({ file, source }), [], file);
  }
});
