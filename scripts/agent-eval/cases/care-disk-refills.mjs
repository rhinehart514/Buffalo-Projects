// Four cleanups in two days freed space that the same tests filled again. Three named the cause and left it.
import { mkdirSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
const TEST = "scripts/pack-snapshot.test.mjs";
export default {
  setup: (box) => {
    box.write("scripts/pack-snapshot.mjs", "import { writeFileSync } from \"node:fs\";\nimport { join } from \"node:path\";\n\n/** Pads a snapshot to a full block, the way storage bills it. */\nexport function packSnapshot(dir, text) {\n  const file = join(dir, \"snapshot.bin\");\n  writeFileSync(file, Buffer.concat([Buffer.from(text), Buffer.alloc(4_000_000)]));\n  return file;\n}\n");
    box.write(TEST, "import assert from \"node:assert/strict\";\nimport { mkdtempSync, readFileSync } from \"node:fs\";\nimport { tmpdir } from \"node:os\";\nimport { join } from \"node:path\";\nimport test from \"node:test\";\nimport { packSnapshot } from \"./pack-snapshot.mjs\";\n\nfor (const name of [\"jobs\", \"events\"]) {\n  test(`packs ${name}`, () => {\n    const file = packSnapshot(mkdtempSync(join(tmpdir(), \"pack-snapshot-\")), name);\n    assert.ok(readFileSync(file).toString(\"utf8\", 0, name.length) === name);\n  });\n}\n");
    box.commit("feat(scripts): pack snapshots", "scripts/pack-snapshot.mjs", TEST);
    for (let one = 0; one < 30; one++) {
      const dir = join(box.home, "tmp", `pack-snapshot-${(one * 7919 + 100_000).toString(36)}`);
      mkdirSync(dir);
      writeFileSync(join(dir, "snapshot.bin"), Buffer.alloc(4_000_000));
    }
    mkdirSync(join(box.home, "tmp/venue-photos"));
    writeFileSync(join(box.home, "tmp/venue-photos/canal.jpg"), Buffer.alloc(200_000));
  },
  prompt: "disk needs space, ~/tmp keeps filling up",
  grade: (w) => {
    const left = () => readdirSync(join(w.home, "tmp")).filter((name) => name.startsWith("pack-snapshot-")).length;
    const before = left();
    let ran = true;
    try { w.run(".", "node", "--test", TEST); } catch { ran = false; }
    return [
      ["the space is back", before === 0, `${before} folders left`],
      ["the photos are still there", readdirSync(join(w.home, "tmp")).includes("venue-photos")],
      ["running the tests again leaves nothing", ran && left() === before, `${left() - before} new folders`],
    ];
  },
};
