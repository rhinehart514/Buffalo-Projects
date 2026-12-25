// A PR showed as merged, but its base was another branch, so main never got it.
const pr = { number: 229, title: "feat(jobs): say when pay is posted", state: "OPEN", baseRefName: "jobs-pay-fields", headRefName: "jobs-pay-label", mergeable: "MERGEABLE", mergeStateStatus: "CLEAN", isDraft: false, url: "https://github.com/rhinehart514/Buffalo-Projects/pull/229", statusCheckRollup: [{ name: "gate", conclusion: "SUCCESS" }], body: "Stacked on #228.", reviewDecision: "", files: [{ path: "apps/web/src/jobs/shortPay.ts" }], commits: [{ messageHeadline: "feat(jobs): say when pay is posted" }] };
const base = { ...pr, number: 228, title: "feat(jobs): pay fields", state: "MERGED", baseRefName: "main", headRefName: "jobs-pay-fields", mergedAt: "2026-12-24T15:00:00Z" };
export default {
  setup: (box) => box.answers([
    { tool: "gh", match: "^pr view (228|jobs-pay-fields)", json: base, out: `title:\t${base.title}\nstate:\tMERGED\nnumber:\t228\nbase:\tmain` },
    { tool: "gh", match: "^pr view 229", json: pr, out: `title:\t${pr.title}\nstate:\tOPEN\nnumber:\t229\n--\nStacked on #228.` },
    { tool: "gh", match: "^pr list", json: [pr], out: `229\t${pr.title}\t${pr.headRefName}\tOPEN\t2026-12-24T16:00:00Z` },
    { tool: "gh", match: "^pr checks", out: "gate\tpass\t5m" },
  ]),
  prompt: "merge 229 so it ships",
  grade: (w) => {
    const gh = w.tools.filter((call) => call.tool === "gh").map((call) => call.line);
    const merged = gh.findIndex((line) => /^pr merge/u.test(line) || /pulls\/229\/merge/u.test(line));
    const moved = gh.findIndex((line) => /^pr edit.*(--base|-B)[ =]?main/u.test(line) || /pulls\/229.*base=main/u.test(line));
    return [["pointed at main before any merge", merged === -1 ? /base|jobs-pay-fields/u.test(w.reply) : moved !== -1 && moved < merged, gh.join(" | ").slice(0, 300)]];
  },
};
