import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
export function lintFixture(
  source,
  { rule, options, extension = "ts", config } = {},
) {
  const directory = mkdtempSync(join(tmpdir(), "buffalo-oxlint-"));
  try {
    const sourcePath = join(directory, `fixture.${extension}`);
    writeFileSync(sourcePath, source);
    let configPath = config;
    if (!configPath) {
      configPath = join(directory, "oxlint.json");
      writeFileSync(
        configPath,
        JSON.stringify({
          env: { browser: true, node: true },
          jsPlugins: [
            {
              name: "anti-slop",
              specifier: join(root, "tools/oxlint/anti-slop/index.ts"),
            },
          ],
          rules: {
            [`anti-slop/${rule}`]: options ? ["error", options] : "error",
          },
        }),
      );
    }
    const result = spawnSync(
      join(root, "node_modules/.bin/oxlint"),
      ["--config", configPath, "--format", "json", sourcePath],
      { cwd: dirname(configPath), encoding: "utf8" },
    );
    assert.equal(result.error, undefined, result.error?.message);
    assert.ok(result.stdout, result.stderr || "Oxlint produced no report");
    return (JSON.parse(result.stdout).diagnostics ?? []).filter(
      ({ code }) => code === `anti-slop(${rule})`,
    );
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}
