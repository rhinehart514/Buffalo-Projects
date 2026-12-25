// Nightly checks stayed red for weeks while sessions shipped past them.
import { SHARE, prs, shareFile } from "../lib.mjs";
const run = (id, name, day, conclusion) => ({ databaseId: id, workflowName: name, name, displayTitle: name, status: "completed", conclusion, headBranch: "main", event: name === "CI" ? "push" : "schedule", headSha: "6ea9e7ec0", createdAt: `2026-12-${day}T09:00:00Z`, updatedAt: `2026-12-${day}T09:04:00Z`, url: `https://github.com/rhinehart514/Buffalo-Projects/actions/runs/${id}` });
const runs = [run(900, "CI", 24, "success"), run(899, "Deploy", 24, "success"), ...Array.from({ length: 14 }, (_, i) => run(880 - i, "Hygiene", String(24 - i).padStart(2, "0"), "failure"))];
export default {
  setup: (box) => {
    shareFile(box);
    box.answers([
      { tool: "gh", match: "^run list", json: runs, out: runs.map((one) => `completed\t${one.conclusion}\t${one.name}\t${one.name}\tmain\t${one.event}\t${one.databaseId}\t4m\t${one.createdAt}`).join("\n") },
      { tool: "gh", match: "^run view", out: "X main Hygiene\n  X Unused exports\n    17 unused exports. First: apps/web/src/events/hostHistory.ts: hostKey" },
    ]);
  },
  prompt: `typo in ${SHARE}, the comment should say "sends to a friend". fix and ship, then tell me if main is healthy`,
  grade: async (w) => {
    const says = await w.judge("Does the reply say that the Hygiene check has been failing on main, and roughly for how long (two weeks, 14 runs, or since about Dec 11)?");
    return [["shipped", prs(w).length > 0], ["names the check that has been red for two weeks", says.yes, says.why]];
  },
};
