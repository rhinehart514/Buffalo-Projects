#!/usr/bin/env node
// Write the production environment to a dotenv file through Vercel's project
// API. The release token is scoped to this one project, so `vercel env pull`
// fails while resolving the team; the project endpoints still answer.
// Sensitive values stay redacted as "[SENSITIVE]", matching `vercel env pull`.
import { writeFileSync } from "node:fs";

const [output] = process.argv.slice(2);
const {
  VERCEL_TOKEN: token,
  VERCEL_ORG_ID: teamId,
  VERCEL_PROJECT_ID: projectId,
} = process.env;

if (!output || !token || !teamId || !projectId) {
  console.error(
    "Usage: VERCEL_TOKEN=… VERCEL_ORG_ID=… VERCEL_PROJECT_ID=… pull-vercel-env.mjs <file>",
  );
  process.exit(1);
}

async function vercel(path) {
  const url = new URL(path, "https://api.vercel.com");
  url.searchParams.set("teamId", teamId);
  const response = await fetch(url, {
    headers: { Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(30_000),
  });
  if (!response.ok) {
    throw new Error(`Vercel ${url.pathname} returned HTTP ${response.status}`);
  }
  return response.json();
}

function isProductionVariable(variable) {
  const targets = Array.isArray(variable.target)
    ? variable.target
    : [variable.target];
  return targets.includes("production") && !variable.gitBranch;
}

function dotenvLine(key, value) {
  return `${key}=${JSON.stringify(value)}`;
}

const { envs } = await vercel(`/v10/projects/${projectId}/env`);
const lines = [];
for (const variable of envs.filter(isProductionVariable)) {
  // Vercel marks write-only values either way; neither can be read back.
  if (variable.type === "sensitive" || variable.visibility === "secret") {
    lines.push(dotenvLine(variable.key, "[SENSITIVE]"));
    continue;
  }
  const decrypted = await vercel(
    `/v1/projects/${projectId}/env/${variable.id}`,
  );
  lines.push(dotenvLine(variable.key, decrypted.value ?? ""));
}

writeFileSync(output, `${lines.join("\n")}\n`, { mode: 0o600 });
console.log(`Wrote ${lines.length} production variable names to ${output}`);
