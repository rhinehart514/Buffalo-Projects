import { type AnalysisKey, type ProjectCheck } from "@buffalo/schema";
// Turn the team's Automation Grid results (free text per cell) into grid
// checks. Deterministic: the cell keeps a short verdict pulled from the text,
// and the full text stays as the detail.

export interface GridData {
  projects: { slug: string; next_step?: string }[];
  cellMap: Record<
    string,
    {
      slug: string;
      analysis: string;
      status: string;
      result: string;
      note: string;
      updated_at: string;
    }
  >;
  reportMap?: Record<string, { id: number; at: string }>;
}

const ANALYSIS_FROM_GRID = new Map<string, AnalysisKey>(
  Object.entries({
    competitors: "rivals",
    consumer: "buyers",
    pricing: "pricing",
    cfo: "economics",
    board: "board",
    smoke: "smoke",
  } satisfies Record<string, AnalysisKey>),
);

function firstClause(text: string): string {
  const clause = text.split(/\s[—-]\s|[;:(]|,\s/)[0]!.trim();
  const capped =
    clause.length <= 24 ? clause : clause.slice(0, 24).replace(/\s+\S*$/, "");
  return capped.charAt(0).toUpperCase() + capped.slice(1);
}

export type Verdict = Pick<
  ProjectCheck,
  "verdict" | "tone" | "simulated" | "value"
>;

export function verdictFor(analysis: AnalysisKey, result: string): Verdict {
  if (analysis === "buyers") {
    const share = /(\d+)%\s*buy/i.exec(result);
    if (share) {
      const percent = Number(share[1]);
      return {
        verdict: `${percent}% buy`,
        value: percent / 100,
        tone: percent >= 40 ? "yes" : percent >= 20 ? "if" : "no",
        simulated: true,
      };
    }
  }
  if (analysis === "board") {
    const average = /avg\s*([\d.]+)/i.exec(result);
    const value = average ? Math.min(1, Number(average[1]) / 10) : undefined;
    const split = /FUND IF\s+(\d-\d)/i.exec(result)?.[1];
    const base = /PASS/i.test(result)
      ? { verdict: "Pass", tone: "no" as const }
      : /CONDITIONS|FUND IF/i.test(result)
        ? {
            verdict: split ? `Fund if ${split.replace("-", "–")}` : "Fund if",
            tone: "if" as const,
          }
        : { verdict: "Fund", tone: "yes" as const };
    const verdict: Verdict = { ...base, simulated: true };
    if (value !== undefined) {
      verdict.value = value;
    }
    return verdict;
  }
  if (analysis === "smoke") {
    return /^ok\b/i.test(result)
      ? { verdict: "OK", tone: "yes", simulated: false }
      : { verdict: "Failing", tone: "no", simulated: false };
  }
  const verdict = firstClause(result);
  const margin =
    analysis === "economics" ? /(\d+)%\s*contribution/i.exec(result) : null;
  const result_: Verdict = {
    verdict: margin ? `${margin[1]}% margin` : verdict,
    tone: /lose|loses|losing|negative/i.test(verdict) ? "no" : "yes",
    simulated: analysis !== "rivals",
  };
  if (margin) {
    result_.value = Number(margin[1]) / 100;
  }
  return result_;
}

export function gridToChecks(
  data: GridData,
  repos: Record<string, string>,
): ProjectCheck[] {
  const nextSteps = new Map(
    data.projects.map((project) => [project.slug, project.next_step]),
  );
  const checks: ProjectCheck[] = [];
  for (const [key, cell] of Object.entries(data.cellMap)) {
    const repo = repos[cell.slug];
    const analysis = ANALYSIS_FROM_GRID.get(cell.analysis);
    const text = (cell.result || cell.note).trim();
    if (!repo || !analysis || cell.status !== "done" || !text) {
      continue;
    }
    const report = data.reportMap?.[key];
    const next = nextSteps.get(cell.slug);
    const check: ProjectCheck = {
      repo,
      analysis,
      ...verdictFor(analysis, text),
      detail: text.slice(0, 1200),
      source: report
        ? `Automation Grid, report ${report.id}`
        : "Automation Grid",
      runAt: new Date(cell.updated_at).toISOString(),
      runBy: "the team's agent",
    };
    if (next) {
      check.nextStep = next.slice(0, 200);
    }
    checks.push(check);
  }
  return checks;
}
