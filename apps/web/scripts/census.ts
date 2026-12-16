// Every human visit, counted without cookies (src/census), beside the agents
// reading the MCP servers. Read-only; prints counts only.
//
//   pnpm --filter @buffalo/web census                       the last 7 days
//   pnpm --filter @buffalo/web census --end 2026-12-20      the 7 days ending then
//   pnpm --filter @buffalo/web census --search-clicks 180   check against Search Console
//   pnpm --filter @buffalo/web census --json
//
// --search-clicks is Search Console's clicks for the same 7 days. Google
// landings in the census should come close; far below means the census misses
// visitors (blocked pings, pages without the ping), far above means it counts
// something that isn't a person.
//
// Uses your gcloud application-default credentials. BP_GCP_PROJECT overrides
// the production project.

import { execFileSync } from "node:child_process";

import { initializeApp } from "firebase-admin/app";
import { z } from "zod";
import { getFirestore } from "firebase-admin/firestore";

import {
  CENSUS_COLLECTION,
  CENSUS_WEEKS_COLLECTION,
  censusDaySchema,
  censusWeekDocSchema,
  censusWeek,
  searchCoverage,
  type CensusDay,
} from "../src/census/report";
import { todayIso } from "../src/time/buffaloDate";

const PROJECT = process.env["BP_GCP_PROJECT"] ?? "buffalo-projects-4ca32";

function flag(name: string): string | null {
  const index = process.argv.indexOf(name);
  return index === -1 ? null : (process.argv[index + 1] ?? null);
}

const agentSideSchema = z.object({
  readers: z.number(),
  returningReaders: z.number(),
  realReads: z.number(),
});
type AgentSide = z.infer<typeof agentSideSchema>;

function agents(): AgentSide | null {
  try {
    const out = execFileSync(
      "node",
      ["scripts/mcp-usage.mjs", "--json", "--since", "7d"],
      { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] },
    );
    return z.object({ others: agentSideSchema }).parse(JSON.parse(out)).others;
  } catch {
    return null;
  }
}

const top = (counts: Map<string, number>, n: number) =>
  [...counts]
    .sort(([, a], [, b]) => b - a)
    .slice(0, n)
    .map(([key, count]) => `${key.replaceAll("_", ".")} ${count}`)
    .join(", ");

async function main() {
  const end = flag("--end") ?? todayIso();
  const clicks = flag("--search-clicks");
  const app = initializeApp({ projectId: PROJECT }, "census");
  const snapshot = await getFirestore(app)
    .collection(CENSUS_COLLECTION)
    .orderBy("date", "desc")
    .limit(60)
    .get();
  const days: CensusDay[] = snapshot.docs.map((doc) =>
    censusDaySchema.parse(doc.data()),
  );
  const weeks = (
    await getFirestore(app)
      .collection(CENSUS_WEEKS_COLLECTION)
      .orderBy("week", "desc")
      .limit(8)
      .get()
  ).docs.map((doc) => censusWeekDocSchema.parse(doc.data()));
  const week = censusWeek(days, end);
  const coverage = searchCoverage(
    week.googleLandings,
    clicks === null ? null : Number(clicks),
  );
  const agentSide = agents();
  if (process.argv.includes("--json")) {
    console.log(
      JSON.stringify(
        {
          week: {
            ...week,
            landings: Object.fromEntries(week.landings),
            campaigns: Object.fromEntries(week.campaigns),
            sections: Object.fromEntries(week.sections),
          },
          coverage,
          agents: agentSide,
          weeks,
        },
        null,
        2,
      ),
    );
    return;
  }
  console.log(
    `People and agents, ${week.start} to ${week.end} (${week.days} of 7 days counted)`,
  );
  console.log(
    `  People, visitor-days:   ${week.visitorDays}  (a person on 3 days counts 3)`,
  );
  console.log(`  Page views:             ${week.views}`);
  console.log(`  Visits by site:         ${top(week.landings, 6) || "none"}`);
  console.log(
    `  Visits by link label:   ${top(week.campaigns, 6) || "none"}  (share, mcp, alerts…)`,
  );
  console.log(`  Sections:               ${top(week.sections, 6) || "none"}`);
  console.log(`  Automated, not counted: ${week.bots}`);
  console.log(
    `  Agents reading:         ${agentSide ? `${agentSide.readers} (${agentSide.returningReaders} on more than one day), ${agentSide.realReads} reads` : "unavailable (pnpm mcp:usage)"}`,
  );
  console.log(
    `  From Google search:     ${week.googleLandings}` +
      (coverage === null
        ? "  (add --search-clicks <Search Console clicks> to check coverage)"
        : `  vs ${clicks} Search Console clicks: the census sees ${Math.round(coverage * 100)}%`),
  );
  console.log("");
  console.log("  ISO week   people  first  back(last week)  again(earlier)");
  for (const week of [...weeks].reverse()) {
    const r = week.returns ?? {};
    console.log(
      `  ${week.week}  ${String(week.visitors ?? 0).padStart(6)}  ${String(r.new ?? 0).padStart(5)}  ${String(r.back ?? 0).padStart(15)}  ${String(r.again ?? 0).padStart(14)}`,
    );
  }
  console.log("");
  console.log("  day         people  views  google");
  for (const day of [...days]
    .reverse()
    .filter((d) => d.date >= week.start && d.date <= week.end)) {
    console.log(
      `  ${day.date}  ${String(day.visitors ?? 0).padStart(6)}  ${String(day.views ?? 0).padStart(5)}  ${String(day.googleLandings ?? 0).padStart(6)}`,
    );
  }
}

main().catch((error: Error) => {
  console.error(error.message);
  process.exitCode = 1;
});
