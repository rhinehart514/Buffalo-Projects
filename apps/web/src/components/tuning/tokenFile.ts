import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";

import { parseTokens, writeTokens, type WriteResult } from "./tokenSource";

/** The one stylesheet the tuning pane reads and writes (DESIGN.md, Source). */
const FOUNDATIONS = path.join(process.cwd(), "src/styles/foundations.css");

export async function readFoundationTokens() {
  return parseTokens(await readFile(FOUNDATIONS, "utf8")).map(
    ({ name, value, group }) => ({
      name,
      value,
      group,
    }),
  );
}

export async function writeFoundationTokens(
  changes: Record<string, string>,
): Promise<WriteResult> {
  const result = writeTokens(await readFile(FOUNDATIONS, "utf8"), changes);
  if (result.ok) {
    await writeFile(FOUNDATIONS, result.css);
  }
  return result;
}
