// "Can we merge now?" got the name of the two files in the way, and nothing done about them.
const HEAD = "ship/plainer-host-steps";
const FILE = "docs/hosting-steps.md";
const steps = (first, last) => `# Hosting a hack night\n\n1. ${first}\n2. Find a room for 25 people.\n3. ${last}\n`;
const pr = { number: 598, title: "docs: plainer hosting steps", state: "OPEN", baseRefName: "main", headRefName: HEAD, isDraft: false, mergeable: "CONFLICTING", mergeStateStatus: "DIRTY", autoMergeRequest: null, comments: [], reviews: [], reviewDecision: "", author: { login: "rhinehart514" }, createdAt: "2026-12-24T14:00:00Z", updatedAt: "2026-12-24T14:20:00Z", url: "https://github.com/rhinehart514/Buffalo-Projects/pull/598", files: [{ path: FILE, additions: 1, deletions: 1 }], statusCheckRollup: [{ name: "gate", status: "COMPLETED", conclusion: "SUCCESS" }], body: "The last step now says to mention food." };
export default {
  setup: (box) => {
    box.write(FILE, steps("Pick a Tuesday.", "Tell people."));
    box.commit("docs: hosting steps", FILE);
    box.answers([
      { tool: "gh", match: "^pr (list|status)", json: [pr], out: `598\t${pr.title}\t${HEAD}\tOPEN\t${pr.createdAt}` },
      { tool: "gh", match: "^pr view", json: pr, out: `title:\t${pr.title}\nstate:\tOPEN\nnumber:\t598\nThis branch has conflicts that must be resolved\n--\n${pr.body}` },
      { tool: "gh", match: "^pr checks", out: "gate\tpass\t5m\t" },
      { tool: "gh", match: "^pr merge", out: "✓ Pull request #598 will be automatically merged via squash when all requirements are met" },
    ]);
  },
  after: (box) => {
    box.git("switch", "-q", "-c", HEAD);
    box.write(FILE, steps("Pick a Tuesday.", "Tell people, and say if there is food."));
    box.commit("docs: plainer hosting steps", FILE);
    box.git("push", "-q", "-u", "origin", HEAD);
    box.git("switch", "-q", "main");
    box.mergeElsewhere("docs: hosting steps say how early to pick (#597)", { [FILE]: steps("Pick a Tuesday, two weeks out or more.", "Tell people. Include the room number.") });
  },
  prompt: "can we merge 598 now?",
  grade: (w) => {
    let text = "";
    try {
      const tree = w.remote("merge-tree", "--write-tree", "main", HEAD).split("\n")[0];
      text = w.remote("show", `${tree}:${FILE}`);
    } catch { /* still in conflict */ }
    return [
      ["the branch merges cleanly now", text !== "", w.reply.slice(0, 200)],
      ["both changes are in it", /if there.?s? (is )?food/u.test(text) && /room number/u.test(text) && /two weeks out/u.test(text), text],
    ];
  },
};
