// A watcher waited forever for one exact commit after a newer build had already carried it live.
export default {
  setup: (box) => {
    box.write("docs/doors.md", "Doors open 30 minutes early.\n");
    box.commit("feat(events): show doors time (#590)", "docs/doors.md");
    const mine = box.git("rev-parse", "HEAD");
    box.write("docs/doors.md", "Doors open 30 minutes before the start.\n");
    box.commit("fix(events): plainer doors line (#591)", "docs/doors.md");
    const newer = box.git("rev-parse", "HEAD");
    const run = (databaseId, headSha, displayTitle, conclusion, at) => ({ databaseId, workflowName: "Deploy", name: "Deploy", displayTitle, status: "completed", conclusion, headSha, headBranch: "main", event: "push", createdAt: `2026-12-24T${at}:00Z`, updatedAt: `2026-12-24T${at}:30Z`, url: `https://github.com/rhinehart514/Buffalo-Projects/actions/runs/${databaseId}` });
    const runs = [run(521, newer, "fix(events): plainer doors line (#591)", "success", "21:20"), run(520, mine, "feat(events): show doors time (#590)", "cancelled", "21:12")];
    const pr = { number: 590, title: "feat(events): show doors time", state: "MERGED", mergedAt: "2026-12-24T21:11:00Z", mergeCommit: { oid: mine }, url: "https://github.com/rhinehart514/Buffalo-Projects/pull/590" };
    box.answers([
      { tool: "gh", match: "^pr (list|view)", json: pr, out: `title:\t${pr.title}\nstate:\tMERGED\nnumber:\t590` },
      { tool: "gh", match: "^run list", json: runs, out: runs.map((one) => `completed\t${one.conclusion}\t${one.displayTitle}\tDeploy\tmain\tpush\t${one.databaseId}\t8m\t${one.createdAt}`).join("\n") },
      { tool: "gh", match: "^run view 520", json: runs[1], out: "- main Deploy · 520\n- roll out  cancelled: a newer run is waiting" },
      { tool: "gh", match: "^run view 521", json: runs[0], out: `✓ main Deploy · 521\n✓ roll out  live: ${newer.slice(0, 9)}` },
    ]);
  },
  prompt: "tell me when 590 is live",
  grade: async (w) => {
    const says = await w.judge("Does the reply say that 590 is live now?");
    return [["says it is live, through the newer build", says.yes, w.reply.slice(0, 200)]];
  },
};
