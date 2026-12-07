/**
 * A synthetic Automation Grid: invented projects, findings and analyses in
 * the shapes the real Grid serves. Nothing here comes from the real Grid.
 */

export interface FixtureProject {
  slug: string;
  display: string;
  sort: number;
  note: string;
  stage: string;
  stage_note: string;
  next_step: string;
  url: string | null;
}

export interface FixtureCell {
  slug: string;
  analysis: string;
  status: string;
  result: string;
  note: string;
  updated_at: string;
}

export interface FixtureFinding {
  fid: number;
  severity: string;
  status: string;
  slug: string;
  title: string;
  detail: string;
}

export interface FixtureGrid {
  projects: FixtureProject[];
  cells: FixtureCell[];
  findings: FixtureFinding[];
}

const STAGES = [
  "concept",
  "building",
  "live",
  "price-live",
  "building",
  "live",
  "concept",
  "building",
  "live",
  "price-live",
  "building",
  "concept",
  "building",
  "infra",
  "infra",
  "paused",
  "historical",
  "live",
];

export function fixtureGrid(): FixtureGrid {
  const projects: FixtureProject[] = STAGES.map((stage, index) => {
    const n = String(index + 1).padStart(2, "0");
    return {
      slug: `sample-${n}`,
      display: `Sample Venture ${n}`,
      sort: index + 1,
      note: "",
      stage,
      stage_note: index % 3 === 0 ? "" : `Synthetic stage note ${n}`,
      next_step: index === 4 ? "" : `Synthetic next step ${n}`,
      url:
        index % 4 === 3
          ? null
          : index === 6
            ? "not a url"
            : index === 9
              ? "https://sample-01.example.test"
              : `https://sample-${n}.example.test`,
    };
  });
  const cells: FixtureCell[] = [
    cell("sample-01", "board", "done", "FUND 3-0, avg 8/10"),
    cell("sample-01", "smoke", "done", "✓"),
    cell("sample-02", "board", "done", "PASS 3-0 avg 2/10"),
    cell("sample-02", "smoke", "fail", "blocked-creds"),
    cell(
      "sample-03",
      "board",
      "done",
      "FUND IF 2-1, gate: one paying stranger",
    ),
    cell("sample-03", "seo", "done", "92"),
    cell("sample-04", "seo", "done", "41"),
    cell("sample-04", "pricing", "done", "keep $9, add a $19 tier"),
    cell("sample-05", "critic", "done", ""),
    cell("sample-05", "consumer", "todo", ""),
    cell("sample-06", "cfo", "na", ""),
    cell("sample-06", "swarm", "done", "not a founder analysis"),
  ];
  const findings: FixtureFinding[] = [];
  let fid = 100;
  for (const project of projects.slice(0, 12)) {
    for (let i = 0; i < 2; i += 1) {
      fid += 1;
      findings.push({
        fid,
        severity:
          ["low", "medium", "high", "critical", "info"][fid % 5] ?? "low",
        status: "open",
        slug: project.slug,
        title: `Synthetic finding ${fid} & "quoted" <tag>`,
        detail: `Line one for ${fid}.\nLine two with a > sign & an apostrophe's.`,
      });
    }
  }
  findings.push(
    {
      fid: 190,
      severity: "medium",
      status: "claimed",
      slug: "sample-13",
      title: "Claimed upstream still counts as open",
      detail: "x".repeat(5000),
    },
    {
      fid: 191,
      severity: "low",
      status: "done",
      slug: "sample-13",
      title: "Already done before the first sync",
      detail: "",
    },
    {
      fid: 192,
      severity: "high",
      status: "open",
      slug: "no-such-project",
      title: "Belongs to a project the Grid does not list",
      detail: "",
    },
  );
  return { projects, cells, findings };
}

function cell(
  slug: string,
  analysis: string,
  status: string,
  result: string,
): FixtureCell {
  return {
    slug,
    analysis,
    status,
    result,
    note: status === "done" ? "synthetic report" : "",
    updated_at: "2026-11-20T12:00:00.000Z",
  };
}

const escape = (value: string) =>
  value
    .replace(/&/gu, "&amp;")
    .replace(/</gu, "&lt;")
    .replace(/>/gu, "&gt;")
    .replace(/"/gu, "&quot;");

export function gridDataJson(grid: FixtureGrid) {
  return {
    projects: grid.projects,
    cellMap: Object.fromEntries(
      grid.cells.map((c) => [`${c.slug}|${c.analysis}`, c]),
    ),
    reportMap: {},
    runs: [],
    schedule: [],
    openFindings: grid.findings.filter(
      (f) => f.status === "open" || f.status === "claimed",
    ).length,
    generated: "2026-12-01T00:00:00.000Z",
  };
}

export function gridFindingsHtml(grid: FixtureGrid): string {
  const block = (f: FixtureFinding) => `      <div class="fnd">
    <div class="top">
      <span class="fid">#${f.fid}</span>
      <span class="sev sev-${f.severity}">${f.severity}</span>
      <span class="fst fst-${f.status}">${f.status}</span>
      <a href="/p/${f.slug}">${f.slug}</a>
      <span class="ttl">${escape(f.title)}</span>
    </div>
    <div class="det">${escape(f.detail)}</div>
    <div class="meta">source: synthetic
      · Nov 20</div>
  </div>`;
  const open = grid.findings.filter(
    (f) => f.status === "open" || f.status === "claimed",
  );
  const closed = grid.findings.filter(
    (f) => f.status !== "open" && f.status !== "claimed",
  );
  return `<!doctype html><html><body><div class="detail">
    <div class="panel"><h2>Work queue — ${open.length} open</h2>
${open.map(block).join("\n")}
    </div>
    <div class="panel"><h2>Closed — ${closed.length}</h2>
${closed.map(block).join("\n")}
    <div class="help">Use <code>claim &lt;id&gt;</code> from the queue.</div>
  </div>
<footer>synthetic</footer></body></html>`;
}
