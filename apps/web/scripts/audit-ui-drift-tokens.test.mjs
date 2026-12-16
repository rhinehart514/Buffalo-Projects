import assert from "node:assert/strict";
import { test } from "node:test";

import {
  collectCustomPropertyGraph,
  expandCustomProperties,
  findBlueGradients,
  findLiteralScaleValues,
  findOffScaleValues,
  findPatternFrameLiterals,
  findUndefinedCustomProperties,
  findVarFallbacks,
  findUngatedHover,
  findCardsOnALine,
  findRingsWithoutEdge,
  findDisplayWithoutSpacing,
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

test("motion durations: 0s and 0ms pass, every other literal in transition and animation fails", () => {
  const source = [
    ".a {",
    "  transition: opacity 0s, transform 0ms;",
    "  transition-duration: 200ms;",
    "  animation-duration: 1.2s;",
    "  animation: rise var(--duration-settle) var(--ease-out) both;",
    "  transition: color var(--duration-micro) ease;",
    "}",
  ].join("\n");
  assert.deepEqual(
    findLiteralScaleValues({ file: "src/a.module.css", source }).map(
      ({ value, line }) => ({ value, line }),
    ),
    [
      { value: "transition-duration: 200ms", line: 3 },
      { value: "animation-duration: 1.2s", line: 4 },
    ],
  );
});

test("CSS module spacing stays on the 4px grid", () => {
  const source = [
    ".a {",
    "  gap: 12px calc(var(--spacing) * 3);",
    "  padding: 0 1px 0.75rem;",
    "  margin-inline: -8px auto;",
    "  row-gap: calc(var(--spacing) * 2.5);",
    "  column-gap: 10%;",
    "  padding: var(--page-top) var(--page-gutter);",
    "  margin: clamp(calc(var(--spacing) * 8), 5vw, 3rem) 0 0;",
    "  margin-left: 0.3em;",
    "  margin-top: -1px;",
    "  width: 24px;",
    "  --pad: 6px;",
    "}",
  ].join("\n");
  assert.deepEqual(
    findOffScaleValues({ file: "app/a.module.css", source }).map(
      ({ name, value, line }) => ({ name, value, line }),
    ),
    [
      { name: "literal spacing", value: "gap: 12px", line: 2 },
      { name: "literal spacing", value: "padding: 0.75rem", line: 3 },
      { name: "literal spacing", value: "margin-inline: -8px", line: 4 },
      { name: "literal spacing", value: "margin: 3rem", line: 8 },
    ],
  );
  for (const file of ["src/styles/globals.css", "src/tokens/a.module.css"]) {
    assert.deepEqual(findOffScaleValues({ file, source }), [], file);
  }
});

test("CSS module radii come from the radius tokens", () => {
  const source = [
    ".a {",
    "  border-radius: var(--radius-card);",
    "  border-radius: 50%;",
    "  border-radius: var(--radius-card) var(--radius-card) 0 0;",
    "  border-top-left-radius: inherit;",
    "  border-radius: 12px;",
    "  border-start-end-radius: 9999px;",
    "  border-radius: var(--local-r);",
    "  border-radius: var(--radius-tag) / 4px;",
    "  border-radius: calc(var(--radius-card) - 1px);",
    "}",
  ].join("\n");
  assert.deepEqual(
    findOffScaleValues({ file: "src/a.module.css", source }).map(
      ({ name, value, line }) => ({ name, value, line }),
    ),
    [
      { name: "literal radius", value: "border-radius: 12px", line: 6 },
      {
        name: "literal radius",
        value: "border-start-end-radius: 9999px",
        line: 7,
      },
      {
        name: "literal radius",
        value: "border-radius: var(--local-r)",
        line: 8,
      },
      { name: "literal radius", value: "border-radius: 4px", line: 9 },
      {
        name: "literal radius",
        value: "border-radius: calc(var(--radius-card) - 1px)",
        line: 10,
      },
    ],
  );
});

test("CSS module media queries break at 640, 1024 and 1280 only", () => {
  const source = [
    "@media (max-width: 639px) { .a { color: red; } }",
    "@media (min-width: 1024px) and (max-width: 1279px) { .a { color: red; } }",
    "@media (width >= 640px) { .a { color: red; } }",
    "@media (width < 1280px) { .a { color: red; } }",
    "@media (1024px <= width) { .a { color: red; } }",
    "@media (prefers-reduced-motion: reduce) { .a { color: red; } }",
    "@media (hover: hover) and (pointer: fine) { .a { color: red; } }",
    "@media (forced-colors: active) { .a { color: red; } }",
    "@media (max-width: 767px) { .a { color: red; } }",
    "@media (max-width: 640px) { .a { color: red; } }",
    "@media (min-width: 1100px) and (prefers-reduced-motion: no-preference) { .a { color: red; } }",
    "@media (max-width: 40rem) { .a { color: red; } }",
    "@media (width <= 640px) { .a { color: red; } }",
    "@media (max-height: 600px) { .a { color: red; } }",
  ].join("\n");
  assert.deepEqual(
    findOffScaleValues({ file: "app/a.module.css", source }).map(
      ({ name, value, line }) => ({ name, value, line }),
    ),
    [
      {
        name: "off-scale breakpoint",
        value: "@media (max-width: 767px)",
        line: 9,
      },
      {
        name: "off-scale breakpoint",
        value: "@media (max-width: 640px)",
        line: 10,
      },
      {
        name: "off-scale breakpoint",
        value: "@media (min-width: 1100px)",
        line: 11,
      },
      {
        name: "off-scale breakpoint",
        value: "@media (max-width: 40rem)",
        line: 12,
      },
      {
        name: "off-scale breakpoint",
        value: "@media (width <= 640px)",
        line: 13,
      },
    ],
  );
});

test("pattern CSS fails on a literal frame length and passes on frame tokens", () => {
  const bad = [
    ".page {",
    "  padding: 24px var(--page-gutter);",
    "  max-width: 70ch;",
    "  grid-template-columns: minmax(0, 1fr) 320px;",
    "  top: calc(var(--layout-nav-offset) + 8px);",
    "}",
  ].join("\n");
  const file = "src/components/patterns/IndexPage.module.css";
  assert.deepEqual(
    findPatternFrameLiterals({ file, source: bad }).map(({ value, line }) => ({
      value,
      line,
    })),
    [
      { value: "padding: 24px", line: 2 },
      { value: "max-width: 70ch", line: 3 },
      { value: "grid-template-columns: 320px", line: 4 },
      { value: "top: 8px", line: 5 },
    ],
  );

  const good = [
    ".page {",
    "  padding: var(--page-top) var(--page-gutter) var(--page-bottom);",
    "  max-width: var(--page-measure);",
    "  grid-template-columns: minmax(0, 1fr) var(--page-rail);",
    "  gap: calc(var(--spacing) * 4);",
    "  margin: 0 auto;",
    "  width: 100%;",
    "  border-left: 1px solid var(--color-line);",
    "  left: -1px;",
    "  font-size: 14px;",
    "}",
  ].join("\n");
  assert.deepEqual(findPatternFrameLiterals({ file, source: good }), []);
  // Only the patterns are held to the frame, for now.
  assert.deepEqual(
    findPatternFrameLiterals({ file: "app/a.module.css", source: bad }),
    [],
  );
});

test("a var() fallback fails in CSS modules and the component foundation", () => {
  const source = [
    ".a { border: 1px solid var(--color-line, transparent); }",
    ".b { transition: opacity var(--duration-micro) ease; }",
    "/* var(--in-a-comment, 0) */",
    ".c { transform-origin: var(--transform-origin, top center); }",
  ].join("\n");
  const found = (file) =>
    findVarFallbacks({ file, source }).map(({ name, value, line }) => ({
      name,
      value,
      line,
    }));
  const expected = [
    {
      name: "var fallback",
      value: "var(--color-line, transparent)",
      line: 1,
    },
    {
      name: "var fallback",
      value: "var(--transform-origin, top center)",
      line: 4,
    },
  ];
  assert.deepEqual(found("src/map/Map.module.css"), expected);
  assert.deepEqual(found("src/styles/component-foundation.css"), expected);
  assert.deepEqual(
    findVarFallbacks({
      file: "src/map/Map.module.css",
      source: ".a { border: 1px solid var(--color-line); }",
    }),
    [],
  );
  for (const file of [
    "src/styles/globals.css",
    "src/styles/a.generated.module.css",
    "app/Row.tsx",
  ]) {
    assert.deepEqual(findVarFallbacks({ file, source }), [], file);
  }
});

test("a :hover rule outside @media (hover: hover) is found; one inside is not", () => {
  const source = [
    ".row:hover { background: var(--color-hover); }",
    "@media (hover: hover) {",
    "  .name:hover { color: var(--color-ink); }",
    "}",
    "@media (min-width: 640px) {",
    "  .cell:hover { color: var(--color-ink); }",
    "}",
  ].join("\n");
  assert.deepEqual(
    findUngatedHover({ file: "src/x/X.module.css", source }).map(
      ({ name, value, line }) => ({ name, value, line }),
    ),
    [
      { name: "hover outside hover media", value: ".row:hover", line: 1 },
      { name: "hover outside hover media", value: ".cell:hover", line: 6 },
    ],
  );
});

test("a white card on a line is found; a shadowed card, a divider and an input are not", () => {
  const source = [
    ".lined { border: 1px solid var(--color-line); border-radius: var(--radius-card); background: var(--color-card); }",
    ".raised { border: 1px solid transparent; border-radius: var(--radius-card); background: var(--color-card); box-shadow: var(--shadow-card); }",
    ".row { border-top: 1px solid var(--color-line); background: var(--color-card); }",
    ".field { border: 1px solid var(--color-line); border-radius: var(--radius-menu); background: var(--color-card); }",
  ].join("\n");
  assert.deepEqual(
    findCardsOnALine({ file: "src/x/X.module.css", source }).map(
      ({ name, value, line }) => ({ name, value, line }),
    ),
    [{ name: "card on a line", value: ".lined", line: 1 }],
  );
});

test("a shadow ring with no border under it is found; an edge on the base rule covers its states", () => {
  const source = [
    ".bare { background: var(--color-card); box-shadow: var(--shadow-card); }",
    ".edged { border: 1px solid transparent; box-shadow: var(--shadow-float); }",
    ".row { border: 1px solid transparent; }",
    ".row:focus-within, .shell .row[aria-pressed] { box-shadow: var(--shadow-card-hover); }",
    ".flat { border: 0; box-shadow: var(--shadow-card); }",
  ].join("\n");
  assert.deepEqual(
    findRingsWithoutEdge({ file: "src/x/X.module.css", source }).map(
      ({ name, value, line }) => ({ name, value, line }),
    ),
    [
      { name: "ring without an edge", value: ".bare", line: 1 },
      { name: "ring without an edge", value: ".flat", line: 5 },
    ],
  );
});

test("the display face without its figures reset and word spacing is found", () => {
  const source = [
    ".name { font-family: var(--font-display); font-weight: var(--font-weight-medium); }",
    ".title { font-family: var(--font-display); font-variant-numeric: normal; word-spacing: var(--word-spacing-display); }",
    ".body { font-family: var(--font-sans); }",
    ".tight { font-family: var(--font-display); font-variant-numeric: normal; }",
  ].join("\n");
  assert.deepEqual(
    findDisplayWithoutSpacing({ file: "src/x/X.module.css", source }).map(
      ({ name, value, line }) => ({ name, value, line }),
    ),
    [
      { name: "display face without its spacing", value: ".name", line: 1 },
      { name: "display face without its spacing", value: ".tight", line: 4 },
    ],
  );
});
