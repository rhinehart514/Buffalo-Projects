// Copy finished founder-pack results from the team's Automation Grid into
// your /app/import cells, for the projects that exist in both.
//
//   pnpm --filter @buffalo/web exec tsx scripts/project-import-seed-grid.ts [--grid http://192.168.1.199:8093] [--push]
//
// Without --push it prints the checks it would write. The grid stays on the
// LAN; only the cells you push leave it.

import { z } from "zod";

import { gridToChecks, type GridData } from "../src/projectImport/gridSeed";

const pushResultSchema = z.object({
  count: z.number().optional(),
  error: z.string().optional(),
});

function arg(name: string, fallback: string): string {
  const index = process.argv.indexOf(name);
  return index === -1 ? fallback : (process.argv[index + 1] ?? fallback);
}

// Grid slug → the GitHub repo the import knows it by.
const REPOS = {
  rodentradar: "rhinehart514/RodentRadar",
  entryping: "36in36/entryping",
  estatesaleusa: "rhinehart514/estatesaleusa",
} satisfies Record<string, string>;

async function main() {
  const grid = arg("--grid", "http://192.168.1.199:8093");
  const response = await fetch(`${grid}/data`, {
    signal: AbortSignal.timeout(10_000),
  });
  if (!response.ok) throw new Error(`Grid answered ${response.status}`);
  const checks = gridToChecks((await response.json()) as GridData, REPOS);
  if (!process.argv.includes("--push")) {
    for (const check of checks)
      console.log(
        `${check.repo}  ${check.analysis.padEnd(10)} ${check.verdict}`,
      );
    console.log(`${checks.length} checks. Add --push to write them.`);
    return;
  }
  const key = process.env["BUFFALO_API_KEY"];
  if (!key?.startsWith("bp_"))
    throw new Error("Set BUFFALO_API_KEY to your bp_ key to push.");
  const base = process.env["BUFFALO_API_URL"] ?? "https://buffaloprojects.com";
  const put = await fetch(`${base}/api/project-import/checks`, {
    method: "PUT",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ checks }),
  });
  const body = pushResultSchema.parse(await put.json().catch(() => ({})));
  if (!put.ok)
    throw new Error(
      `Push failed (${put.status}): ${body.error ?? "no detail"}`,
    );
  console.log(`Wrote ${body.count} checks → ${base}/app/import`);
}

main().catch((error: Error) => {
  console.error(error.message);
  process.exit(1);
});
