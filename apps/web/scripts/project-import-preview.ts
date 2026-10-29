// Preview what one GitHub sign-in would import, using your local `gh` login.
//
//   pnpm --filter @buffalo/web exec tsx scripts/project-import-preview.ts [--days 90] [--out file.html] [--push]
//
// Read-only on GitHub. Writes a local HTML page and JSON next to it. With
// --push it also sends the import to your Buffalo Projects account
// (/app/import), using BUFFALO_API_KEY and BUFFALO_API_URL (default
// https://buffaloprojects.com).

import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";

import { z } from "zod";

import {
  importGitHubProjects,
  type ImportedProject,
} from "../src/projectImport/github";

function arg(name: string, fallback: string): string {
  const index = process.argv.indexOf(name);
  return index === -1 ? fallback : (process.argv[index + 1] ?? fallback);
}

const esc = (value: string) =>
  value.replace(
    /[&<>"]/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!,
  );

const STAGE_LABEL = {
  live: "Live",
  building: "Building",
  quiet: "Quiet",
} as const;

function ago(iso: string): string {
  const days = Math.floor((Date.now() - Date.parse(iso)) / 86_400_000);
  return days === 0 ? "today" : days === 1 ? "yesterday" : `${days}d ago`;
}

function card(p: ImportedProject): string {
  const agentShare = p.commits30d
    ? Math.round((p.agentCommits30d / p.commits30d) * 100)
    : 0;
  return `<article class="card ${p.stage}">
  <header><span class="stage">${STAGE_LABEL[p.stage]}</span><span class="owner">${esc(p.owner)}${p.private ? " · private" : ""}</span></header>
  <h3>${esc(p.name)}</h3>
  <p class="desc">${p.description ? esc(p.description) : "<em>No description yet</em>"}</p>
  ${p.liveUrl ? `<a class="url" href="${esc(p.liveUrl)}">${esc(p.liveUrl.replace(/^https?:\/\//, "").replace(/\/$/, ""))}</a> <span class="muted">${p.liveStatus ?? "no answer"} · from ${p.liveUrlSource}</span>` : '<span class="muted">No public URL found</span>'}
  <dl>
    <div><dt>30 days</dt><dd>${p.commits30d}${p.commitsCapped ? "+" : ""} commits · ${p.activeDays30d} active days</dd></div>
    <div><dt>Agents</dt><dd>${p.agents.length ? `${esc(p.agents.join(", "))} · ${agentShare}% of commits` : "none detected"}</dd></div>
    <div><dt>People</dt><dd>${p.people.length ? esc(p.people.join(", ")) : "-"}</dd></div>
    <div><dt>Built with</dt><dd>${esc(p.languages.join(", ") || "-")}</dd></div>
    <div><dt>Last push</dt><dd>${ago(p.pushedAt)}${p.lastDeploy ? ` · deploy ${esc(p.lastDeploy.state)} ${ago(p.lastDeploy.at)}` : ""}</dd></div>
  </dl>
  ${p.findings.length ? `<ul class="findings">${p.findings.map((f) => `<li>${esc(f)}</li>`).join("")}</ul>` : ""}
</article>`;
}

function page(projects: ImportedProject[], login: string): string {
  const order = { live: 0, building: 1, quiet: 2 } as const;
  const sorted = [...projects].sort(
    (a, b) => order[a.stage] - order[b.stage] || b.commits30d - a.commits30d,
  );
  const commits = projects.reduce((sum, p) => sum + p.commits30d, 0);
  const agentCommits = projects.reduce((sum, p) => sum + p.agentCommits30d, 0);
  const teammates = new Set(
    projects.flatMap((p) => p.people).filter((person) => person !== login),
  );
  const broken = projects.filter((p) =>
    p.findings.some((f) => /failed|returns|didn't answer/.test(f)),
  );
  const count = (stage: keyof typeof order) =>
    projects.filter((p) => p.stage === stage).length;
  return `<!doctype html><html><head><meta charset="utf-8"><title>${esc(login)} · imported from GitHub</title>
<meta name="viewport" content="width=device-width,initial-scale=1">
<style>
  body{margin:0;font:15px/1.45 system-ui,-apple-system,sans-serif;background:#fafaf8;color:#16181d}
  main{max-width:1180px;margin:0 auto;padding:32px 24px 64px}
  h1{font-size:28px;margin:0 0 4px} .lede{color:#5b6170;margin:0 0 24px}
  .stats{display:flex;gap:28px;flex-wrap:wrap;margin:0 0 28px}
  .stats b{display:block;font-size:26px} .stats span{color:#5b6170;font-size:13px}
  .grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(330px,1fr));gap:14px}
  .card{background:#fff;border:1px solid #e6e4df;border-radius:12px;padding:14px 16px}
  .card header{display:flex;justify-content:space-between;font-size:12px;color:#5b6170}
  .stage{font-weight:600;padding:1px 8px;border-radius:99px;background:#eef0f3}
  .live .stage{background:#e3f6ea;color:#17703c} .building .stage{background:#e6effc;color:#1d4fa8}
  .card h3{margin:8px 0 2px;font-size:17px} .desc{margin:0 0 8px;color:#3b4050;font-size:14px}
  .url{color:#1d4fa8;text-decoration:none;font-weight:500} .muted{color:#8a8f9c;font-size:12px}
  dl{margin:10px 0 0;font-size:13px} dl div{display:flex;gap:8px;padding:2px 0} dt{color:#8a8f9c;min-width:74px} dd{margin:0}
  .findings{margin:10px 0 0;padding:8px 10px 8px 26px;background:#fff6e6;border-radius:8px;font-size:13px;color:#7a4b00}
</style></head><body><main>
<h1>${esc(login)}'s projects</h1>
<p class="lede">Imported from one GitHub sign-in. Nothing typed. Repositories pushed in the last ${arg("--days", "90")} days, read-only.</p>
<div class="stats">
  <div><b>${projects.length}</b><span>projects</span></div>
  <div><b>${count("live")}</b><span>live</span></div>
  <div><b>${count("building")}</b><span>building</span></div>
  <div><b>${commits}</b><span>commits, 30 days (busiest capped at 100)</span></div>
  <div><b>${commits ? Math.round((agentCommits / commits) * 100) : 0}%</b><span>co-authored by agents</span></div>
  <div><b>${teammates.size}</b><span>teammates found</span></div>
  <div><b>${broken.length}</b><span>need a fix</span></div>
</div>
<div class="grid">${sorted.map(card).join("\n")}</div>
</main></body></html>`;
}

async function main() {
  const token = execFileSync("gh", ["auth", "token"], {
    encoding: "utf8",
  }).trim();
  const login = execFileSync("gh", ["api", "user", "--jq", ".login"], {
    encoding: "utf8",
  }).trim();
  const days = Number(arg("--days", "90"));
  const started = Date.now();
  const projects = await importGitHubProjects({ token, sinceDays: days });
  const out = resolve(arg("--out", "../../output/project-import/preview.html"));
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, page(projects, login));
  writeFileSync(
    out.replace(/\.html$/, ".json"),
    JSON.stringify(projects, null, 2),
  );
  console.log(
    `${projects.length} projects imported in ${((Date.now() - started) / 1000).toFixed(1)}s → ${out}`,
  );
  if (process.argv.includes("--push")) await push(login, projects);
}

const pushResultSchema = z.object({
  count: z.number().optional(),
  error: z.string().optional(),
});

async function push(login: string, projects: ImportedProject[]) {
  const key = process.env["BUFFALO_API_KEY"];
  if (!key?.startsWith("bp_")) {
    throw new Error(
      "Set BUFFALO_API_KEY to your bp_ key (Settings → API key) to push.",
    );
  }
  const base = process.env["BUFFALO_API_URL"] ?? "https://buffaloprojects.com";
  const response = await fetch(`${base}/api/project-import/snapshot`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ login, projects }),
  });
  const body = pushResultSchema.parse(await response.json().catch(() => ({})));
  if (!response.ok)
    throw new Error(
      `Push failed (${response.status}): ${body.error ?? "no detail"}`,
    );
  console.log(`Pushed ${body.count} projects → ${base}/app/import`);
}

main().catch((error: Error) => {
  console.error(error);
  process.exit(1);
});
