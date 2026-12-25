import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { afterEach, test } from "node:test";

import {
  collectUiDrift,
  compareUiDriftToBaseline,
  createUiDriftBaseline,
  UI_DRIFT_FINDING_FIXES,
  uiDriftBaselineTotals,
  undefinedCustomPropertyErrors,
} from "./audit-ui-drift.mjs";
import { totalsGrowth } from "../../../scripts/baseline-growth.mjs";

const fixtures = [];

afterEach(async () => {
  await Promise.all(
    fixtures
      .splice(0)
      .map((path) => rm(path, { force: true, recursive: true })),
  );
});

async function fixture(files) {
  const root = await mkdtemp(join(tmpdir(), "buffalo-ui-drift-"));
  fixtures.push(root);
  for (const [path, contents] of Object.entries(files)) {
    const absolute = join(root, path);
    await mkdir(join(absolute, ".."), { recursive: true });
    await writeFile(absolute, contents);
  }
  return root;
}

test("detects vendor escapes while allowing the owned Base UI and icon boundaries", async () => {
  const root = await fixture({
    "src/styles/globals.css":
      ":focus-visible { outline: 2px solid currentColor; }\n",
    "src/components/ui/Dialog.tsx":
      'import { Dialog } from "@base-ui/react/dialog";\nexport { Dialog };\n',
    "src/icons/index.ts":
      'export { XIcon } from "@phosphor-icons/react/ssr";\n',
    "app/escape.tsx":
      'import { Dialog } from "@base-ui/react/dialog";\nimport { Calendar } from "react-aria-components";\nimport { X } from "lucide-react";\nexport const view = <div className="rounded-[13px] bg-[#fff]">{Dialog}{Calendar}{X}</div>;\n',
  });

  const report = collectUiDrift(root);
  assert.equal(report.totals.get("direct behavior primitive import"), 2);
  assert.equal(report.totals.get("direct icon vendor import"), 1);
  assert.equal(report.totals.get("hardcoded color"), 1);
});

test("enforces layered imports", async () => {
  const root = await fixture({
    "src/styles/globals.css":
      ":focus-visible { outline: 2px solid currentColor; }\n",
    "src/map/MapControl.tsx": "export function MapControl() { return null; }\n",
    "src/components/ui/MapButton.tsx":
      'import { MapControl } from "@/map/MapControl";\nexport function MapButton() { return <MapControl />; }\n',
    "app/product/page.tsx":
      'import { Button } from "@/components/ui";\nexport default function Page() { return <Button />; }\n',
  });

  const report = collectUiDrift(root);
  assert.equal(report.totals.get("ui import outside foundation"), 1);
  assert.equal(report.totals.get("ui barrel import"), 1);
});

test("patterns import components, lib, icons, styles, time, tokens and utils, never a domain folder", async () => {
  const root = await fixture({
    "src/styles/globals.css":
      ":focus-visible { outline: 2px solid currentColor; }\n",
    "src/components/patterns/Fine.tsx":
      'import { Button } from "@/components/ui/Button";\nimport { Spin } from "@/components/motion/spin";\nimport { X } from "@/icons";\nimport { cn } from "@/lib/utils";\nimport { log } from "@/utils/logger";\nimport { HOUR_MS } from "@/time/duration";\nexport const Fine = () => null;\n',
    "src/components/patterns/Leak.tsx":
      'import { jobTitle } from "@/jobs/title";\nimport { Face } from "../../profile/Face";\nexport const Leak = () => null;\n',
  });

  const leaks = collectUiDrift(root).findings.filter(
    (finding) => finding.name === "ui import outside foundation",
  );
  assert.deepEqual(
    leaks.map((finding) => [finding.file, finding.value]),
    [
      ["src/components/patterns/Leak.tsx", "@/jobs/title"],
      ["src/components/patterns/Leak.tsx", "../../profile/Face"],
    ],
  );
  assert.match(
    UI_DRIFT_FINDING_FIXES["ui import outside foundation"],
    /patterns import only/u,
  );
});

test("light only, live text in link blue, status text in its ink", async () => {
  const root = await fixture({
    "src/styles/globals.css":
      ":focus-visible { outline: 2px solid currentColor; }\n",
    "src/jobs/Row.tsx":
      'export const Row = <p className="dark:bg-ink hover:text-live text-warn text-error/80">x</p>;\n',
    "src/jobs/Fine.tsx":
      'const themes = { dark: "embed-dark" };\nexport const Fine = <p className="text-link bg-live text-warn-ink text-error-ink border-error">x</p>;\n',
    "src/jobs/row.module.css":
      ".when { color: var(--color-live); }\n.dot { background: var(--color-live); outline-color: var(--color-live); }\n.bad { color: var(--color-warn); }\n.good { color: var(--color-warn-ink); }\n@media (prefers-color-scheme: dark) { .x { opacity: 1; } }\n",
  });

  const report = collectUiDrift(root);
  assert.equal(report.totals.get("dark mode"), 2);
  assert.equal(report.totals.get("live text"), 2);
  assert.equal(report.totals.get("status text without ink"), 3);
  assert.equal(
    report.findings.some((finding) => finding.file === "src/jobs/Fine.tsx"),
    false,
  );
  assert.match(UI_DRIFT_FINDING_FIXES["live text"], /text-link/u);
  assert.match(UI_DRIFT_FINDING_FIXES["status text without ink"], /-ink/u);
  assert.match(UI_DRIFT_FINDING_FIXES["dark mode"], /light only/u);
});

test("a primitive keeps no CSS module, no title= tooltip and no magic link copy", async () => {
  const root = await fixture({
    "src/styles/globals.css":
      ":focus-visible { outline: 2px solid currentColor; }\n",
    "src/components/ui/Rows.module.css": ".row { display: grid; }\n",
    "src/components/patterns/Grid.module.css": ".grid { display: grid; }\n",
    "src/jobs/Pay.tsx":
      'export const Pay = ({ pay }) => (\n  <span\n    className="pay"\n    title={pay}\n  >\n    {pay}\n  </span>\n);\nexport const Map = <iframe title="Map" src="/m" />;\nexport const Head = <DetailHead title="Jobs" />;\n',
    "src/emailDoor/copy.ts":
      'export const lead = "We sent you a magic link.";\n',
  });

  const report = collectUiDrift(root);
  assert.deepEqual(
    report.findings
      .filter((finding) =>
        [
          "ui primitive css module",
          "title tooltip",
          "magic link copy",
        ].includes(finding.name),
      )
      .map((finding) => [finding.name, finding.file, finding.value]),
    [
      [
        "ui primitive css module",
        "src/components/ui/Rows.module.css",
        "Rows.module.css",
      ],
      ["magic link copy", "src/emailDoor/copy.ts", "magic link"],
      ["title tooltip", "src/jobs/Pay.tsx", "<span title=>"],
    ],
  );
  assert.match(
    UI_DRIFT_FINDING_FIXES["ui primitive css module"],
    /component-foundation\.css/u,
  );
  assert.match(UI_DRIFT_FINDING_FIXES["title tooltip"], /Tooltip/u);
});

test("names the replacement when code imports a retired container, label or empty state", async () => {
  const root = await fixture({
    "src/styles/globals.css":
      ":focus-visible { outline: 2px solid currentColor; }\n",
    "app/product/page.tsx":
      'import { Card } from "@/components/ui/Card";\nimport { Badge } from "../../src/components/ui/Badge";\nimport { Plate } from "@/components/composition/Plate";\nimport { EmptyState } from "@/components/ui/EmptyState";\nexport default function Page() { return <Card><Badge /><Plate /><EmptyState /></Card>; }\n',
    "app/product/fine.tsx":
      'import { Plate } from "@/components/ui/Plate";\nimport { Tag } from "@/components/ui/Tag";\nexport const view = <Plate><Tag /></Plate>;\n',
  });

  const report = collectUiDrift(root);
  assert.equal(report.totals.get("retired ui component import"), 4);
  const card = report.findings.find(
    (finding) =>
      finding.name === "retired ui component import" &&
      finding.value.startsWith("@/components/ui/Card"),
  );
  assert.match(card?.value ?? "", /use Plate/u);
  assert.equal(
    report.findings.some((finding) => finding.file === "app/product/fine.tsx"),
    false,
  );
});

test("distinguishes numbered metadata keys from actual color literals", async () => {
  const root = await fixture({
    "src/stores.ts": `export const stores = {
      "Amherst, NY #0213": "Amherst, NY",
      'Batavia, NY #0311': 'Batavia, NY',
      "#1234": "selector",
      color: "#1234",
      border: "1px solid #0123",
    };`,
    "app/surface.css": ".surface { color: #1234; border: 1px solid #0123; }",
  });
  const report = collectUiDrift(root);
  assert.equal(report.totals.get("hardcoded color"), 5);
  assert.equal(
    report.findings.some((finding) => finding.value === "#0213"),
    false,
  );
  assert.equal(
    report.findings.some((finding) => finding.value === "#0311"),
    false,
  );
});

test("ratchets React 18 wrappers and missing slots inside owned UI primitives", async () => {
  const root = await fixture({
    "src/styles/globals.css":
      ":focus-visible { outline: 2px solid currentColor; }\n",
    "src/components/ui/LegacyButton.tsx":
      'import { forwardRef, useContext } from "react";\nconst Context = {};\nexport const LegacyButton = forwardRef<HTMLButtonElement>((props, ref) => <button ref={ref} {...props} />);\nexport function Consumer() { return useContext(Context); }\n',
    "src/components/ui/Button.tsx":
      'export function Button() { return <button data-slot="button" />; }\n',
    "src/components/ui/index.ts": 'export { Button } from "./Button";\n',
    "src/components/ui/fieldShared.tsx":
      'export function helper() { return "field"; }\n',
  });

  const report = collectUiDrift(root);
  assert.equal(report.totals.get("legacy React wrapper pattern"), 2);
  assert.equal(report.totals.get("ui primitive data-slot missing"), 1);
});

test("keeps overlay roles inside the owned primitives and patterns", async () => {
  const root = await fixture({
    "src/styles/globals.css":
      ":focus-visible { outline: 2px solid currentColor; }\n",
    "src/components/ui/Dialog.tsx":
      'export function Dialog() { return <div data-slot="dialog" role="dialog" />; }\n',
    "src/components/patterns/Panel.tsx":
      'export function Panel() { return <div role="dialog" />; }\n',
    "src/profile/Panel.tsx":
      'export function Mine() { return <><div role="dialog" /><div role={"menu"} /><dialog open /></>; }\n',
  });

  const report = collectUiDrift(root);
  const overlays = report.findings.filter(
    (finding) => finding.name === "hand-rolled overlay",
  );
  assert.deepEqual(
    overlays.map((finding) => finding.file),
    ["src/profile/Panel.tsx", "src/profile/Panel.tsx", "src/profile/Panel.tsx"],
  );
  assert.match(overlays[0].value, /use Sheet .* or Panel/u);
  assert.match(overlays[1].value, /use DropdownMenu/u);
  assert.match(overlays[2].value, /^<dialog>: use Sheet/u);
});

test("keeps one feedback channel, one icon system and no retired profile parts", async () => {
  const root = await fixture({
    "src/styles/globals.css":
      ":focus-visible { outline: 2px solid currentColor; }\n",
    "src/components/patterns/Say/say.ts":
      'import { toast } from "sonner";\nexport const say = () => toast("x");\n',
    "src/settings/Save.tsx":
      'import { toast } from "sonner";\nexport const save = () => toast.success("Saved");\n',
    "src/components/ui/Icon.tsx":
      'export function Icon() { return <svg data-slot="icon"><path d="M5 12h14" /></svg>; }\n',
    "src/profile/Glyph.tsx":
      'export function Glyph() { return <svg><path d="m6 9 6 6 6-6" /></svg>; }\n',
    "src/profile/Spark.tsx":
      "export function Spark({ path }) { return <svg><path d={path} /></svg>; }\n",
    "app/NotFoundContent.tsx":
      'export function NotFoundContent() { return <svg><path d="M116 103 L65 173" /></svg>; }\n',
    "src/profile/Row.tsx":
      'import { AnswerPanel, Move, useReturnFocus } from "./parts";\nexport const Row = () => null;\n',
  });

  const report = collectUiDrift(root);
  assert.equal(report.totals.get("toast outside Say"), 1);
  assert.equal(report.totals.get("inline svg icon"), 1);
  assert.equal(report.totals.get("retired profile part"), 1);
  const named = report.findings.filter((finding) =>
    ["toast outside Say", "inline svg icon", "retired profile part"].includes(
      finding.name,
    ),
  );
  assert.deepEqual(
    named.map((finding) => [finding.file, finding.value]),
    [
      [
        "src/profile/Glyph.tsx",
        "draw it as an entry in src/components/ui/Icon.tsx and render <Icon name>",
      ],
      [
        "src/profile/Row.tsx",
        `Move moved: import it from @/components/ui/Button (variant="move" or "move-quiet")`,
      ],
      [
        "src/settings/Save.tsx",
        `sonner: use say({ look: "toast", ... }) from @/components/patterns/Say/say`,
      ],
    ],
  );
});

test("ratchet allows removals but catches a new equal-count finding", () => {
  const reviewed = {
    findings: [
      {
        file: "app/example.tsx",
        name: "hardcoded color",
        value: "#fff",
        sample: 'className="bg-[#fff]"',
      },
      {
        file: "app/example.tsx",
        name: "arbitrary radius",
        value: "rounded-[13px]",
        sample: 'className="rounded-[13px]"',
      },
    ],
  };
  const baseline = createUiDriftBaseline(reviewed);

  assert.deepEqual(compareUiDriftToBaseline(reviewed, baseline), []);
  assert.deepEqual(
    compareUiDriftToBaseline({ findings: [reviewed.findings[1]] }, baseline),
    [],
  );

  const changed = {
    findings: [
      {
        ...reviewed.findings[1],
        value: "rounded-[14px]",
        sample: 'className="rounded-[14px]"',
      },
    ],
  };
  assert.deepEqual(
    compareUiDriftToBaseline(changed, baseline).map(({ name, value }) => ({
      name,
      value,
    })),
    [{ name: "arbitrary radius", value: "rounded-[14px]" }],
  );
});

test("ratchet counts duplicate occurrences of an unchanged finding", () => {
  const finding = {
    file: "app/example.tsx",
    name: "hardcoded color",
    value: "#fff",
    sample: 'className="bg-[#fff]"',
  };
  const baseline = createUiDriftBaseline({ findings: [finding] });

  assert.deepEqual(
    compareUiDriftToBaseline({ findings: [finding, finding] }, baseline).map(
      ({ name, value, count }) => ({ name, value, count }),
    ),
    [{ name: "hardcoded color", value: "#fff", count: 1 }],
  );
});

test("ratchet identity keeps literals beyond the display sample", () => {
  const prefix = 'className="' + "x".repeat(260);
  const baselineFinding = {
    file: "app/example.tsx",
    name: "hardcoded color",
    value: "#fff",
    context: `${prefix} #fff\"`,
    sample: `${prefix.slice(0, 240)}`,
  };
  const baseline = createUiDriftBaseline({ findings: [baselineFinding] });

  assert.deepEqual(
    compareUiDriftToBaseline(
      {
        findings: [
          {
            ...baselineFinding,
            value: "#000",
            context: `${prefix} #000\"`,
          },
        ],
      },
      baseline,
    ).map(({ name, value }) => ({ name, value })),
    [{ name: "hardcoded color", value: "#000" }],
  );
});

test("colors cover handwritten CSS/TSX, legacy exemptions and test files", async () => {
  const root = await fixture({
    "src/styles/globals.css": ":root { --bad: #abcdef; }",
    "src/styles/buffalo-foundation.css": ".bad { color: RGB(1 2 3 / 50%); }",
    "src/styles/theme.ts": 'export const color = "hsl(30 20% 10%)";',
    "src/styles/design-system.ts": 'export const color = "oklch(0.7 0.2 150)";',
    "src/lib/ogTheme.ts": 'export const color = "rgba(1, 2, 3, 0.4)";',
    "app/manifest.ts": 'export const color = "#aabbccdd";',
    "app/local.module.css": ".bad { border-color: hsla(30, 20%, 10%, .5); }",
    "app/page.tsx":
      'export const view = <div className="bg-[#abc] text-[rgb(1_2_3)] border-[hsl(30_20%_10%)] shadow-[0_0_2px_oklch(0.7_0.2_150)] ring-[0_0_#abcd]" />;',
    "src/sample.test.tsx":
      'export const view = <div style={{ color: "#123456" }} />;',
  });
  const report = collectUiDrift(root);
  assert.equal(report.totals.get("hardcoded color"), 13);
  assert.equal(new Set(report.findings.map(({ file }) => file)).size, 9);
});

test("allows semantic color wrappers, the foundations and generated artifacts", async () => {
  const root = await fixture({
    "app/page.tsx":
      'export const view = <div className="bg-background text-foreground bg-[hsl(var(--primary))]" style={{ color: "rgb( var(--brand) / 0.2)" }} />;',
    "app/local.css":
      ".good { color: hsl(\n  var(--foreground)); background: oklch(var(--local-color)); }",
    "src/styles/foundations.css":
      "@theme { --color-ink: oklch(14.1% 0.004 286); }",
    "src/tokens/foundations.ts":
      'export const FOUNDATIONS = { ink: "#09090B" };',
    "src/styles/tokens.generated.css": ":root { --color: #abcdef; }",
    "src/styles/theme.generated.css": ":root { --color: oklch(0.7 0.2 150); }",
    "src/theme.generated.tsx": 'export const color = "rgb(1 2 3)";',
  });
  assert.equal(collectUiDrift(root).totals.get("hardcoded color"), 0);
});

test("color identity rejects replacement and duplication while removals pass", async () => {
  const root = await fixture({
    "app/local.css": ".old { color: oklch(0.7 0.2 150); }",
  });
  const baseline = createUiDriftBaseline(collectUiDrift(root));
  await writeFile(
    join(root, "app/local.css"),
    ".new { color: oklch(0.8 0.2 150); }",
  );
  assert.equal(
    compareUiDriftToBaseline(collectUiDrift(root), baseline).length,
    1,
  );
  await writeFile(
    join(root, "app/local.css"),
    ".old { color: oklch(0.7 0.2 150); }\n.old { color: oklch(0.7 0.2 150); }",
  );
  assert.equal(
    compareUiDriftToBaseline(collectUiDrift(root), baseline)[0].count,
    1,
  );
  await writeFile(join(root, "app/local.css"), "");
  assert.deepEqual(
    compareUiDriftToBaseline(collectUiDrift(root), baseline),
    [],
  );
});

test("UI growth uses occurrence totals, stable trailer keys and per-rule deltas", () => {
  const base = {
    categories: {
      "hardcoded color": [{ count: 3 }, { count: 2 }],
      "arbitrary radius": [{ count: 4 }],
    },
  };
  const moved = {
    categories: {
      "hardcoded color": [{ count: 5 }],
      "arbitrary radius": [{ count: 1 }],
    },
  };
  assert.deepEqual(
    totalsGrowth(uiDriftBaselineTotals(base), uiDriftBaselineTotals(moved)),
    [],
  );
  moved.categories["hardcoded color"].push({ count: 2 });
  moved.categories["native product control"] = [{ count: 1 }];
  assert.deepEqual(
    totalsGrowth(uiDriftBaselineTotals(base), uiDriftBaselineTotals(moved)),
    [
      { key: "hardcoded-color", from: 5, to: 7, delta: 2 },
      { key: "native-product-control", from: 0, to: 1, delta: 1 },
    ],
  );
});

test("multiline color identity includes channels beyond the opening source line", async () => {
  const file = "app/local.css";
  const root = await fixture({
    [file]: ".old { color: rgb(\n  1 2 var(--blue-channel) / 0.5\n); }",
  });
  const baseline = createUiDriftBaseline(collectUiDrift(root));
  await writeFile(
    join(root, file),
    ".old { color: rgb(\n  1 3 var(--blue-channel) / 0.5\n); }",
  );
  const newFindings = compareUiDriftToBaseline(collectUiDrift(root), baseline);
  assert.equal(newFindings.length, 1);
  assert.equal(newFindings[0].value, "rgb( 1 3 var(--blue-channel) / 0.5 )");
});

test("only the foundations may write a literal color; other token files are scanned", async () => {
  const root = await fixture({
    "src/tokens/brand.ts": 'export const brand = "#1e5be6";',
    "src/tokens/folderSurfaces.css": ".gf-root { --folder-ink: #141416; }",
    "src/styles/foundations.css":
      "@theme { --color-ink: oklch(14.1% 0.004 286); }",
    "src/tokens/foundations.ts":
      'export const FOUNDATIONS = { ink: "#09090B" };',
  });
  const report = collectUiDrift(root);
  assert.deepEqual(
    report.findings
      .filter(({ name }) => name === "hardcoded color")
      .map(({ file }) => file)
      .sort(),
    ["src/tokens/brand.ts", "src/tokens/folderSurfaces.css"],
  );
});

test("an undefined var() fails --check with a message naming the fix, and cannot be baselined", async () => {
  const root = await fixture({
    "src/styles/globals.css":
      ":root { --bp-width: 24px; }\n:focus-visible { outline: 2px solid currentColor; }\n",
    "app/page.module.css":
      ".panel { width: var(--bp-width); }\n.old { width: var(--bp-width-panel); }\n",
  });
  const report = collectUiDrift(root);
  assert.deepEqual(
    report.undefinedCustomProperties.map(({ name, file }) => ({ name, file })),
    [{ name: "--bp-width-panel", file: "app/page.module.css" }],
  );
  const baseline = createUiDriftBaseline(report);
  assert.equal(
    Object.values(baseline.categories)
      .flat()
      .some((entry) => entry.value.includes("--bp-width-panel")),
    false,
  );
  const errors = undefinedCustomPropertyErrors(report).join("\n");
  assert.match(errors, /app\/page\.module\.css:2 --bp-width-panel/u);
  assert.match(errors, /Fix: point the read at the real token/u);
});
