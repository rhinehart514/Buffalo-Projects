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
      'import { Dialog } from "@base-ui/react/dialog";\nimport { X } from "lucide-react";\nexport const view = <div className="rounded-[13px] bg-[#fff]">{Dialog}{X}</div>;\n',
  });

  const report = collectUiDrift(root);
  assert.equal(report.totals.get("direct behavior primitive import"), 1);
  assert.equal(report.totals.get("direct icon vendor import"), 1);
  assert.equal(report.totals.get("arbitrary radius"), 1);
  assert.equal(report.totals.get("hardcoded color"), 1);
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
