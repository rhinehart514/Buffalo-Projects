import assert from "node:assert/strict";
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { afterEach, test } from "node:test";

import {
  collectUiDrift,
  compareUiDriftToBaseline,
  createUiDriftBaseline,
} from "./audit-ui-drift.mjs";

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
  assert.equal(report.totals.get("arbitrary radius"), 1);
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

test("keeps native product controls behind owned UI primitives", async () => {
  const root = await fixture({
    "src/styles/globals.css":
      ":focus-visible { outline: 2px solid currentColor; }\n",
    "src/components/ui/Button.tsx":
      'export function Button() { return <button data-slot="button" />; }\n',
    "app/page.tsx":
      'export default function Page() { return <><button>Save</button><input aria-label="Name" /></>; }\n',
    "app/upload.tsx":
      'export function Upload() { return <input type="file" className="hidden" />; }\n',
    "app/form.tsx":
      'export function Form() { return <input data-native-control="honeypot" type="text" />; }\n',
    "app/global-error.tsx":
      "export default function GlobalError() { return <button>Retry</button>; }\n",
  });

  const report = collectUiDrift(root);
  assert.equal(report.totals.get("native product control"), 2);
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
