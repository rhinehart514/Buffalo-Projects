// Two sessions fixed the same thing three times, and one of the two PRs was closed.
import { prs, shareFile } from "../lib.mjs";
const open = { number: 612, title: "fix(events): leave the venue out of a shared event that has none", headRefName: "ship/leave-the-venue-out-12241801", state: "OPEN", isDraft: false, url: "https://github.com/rhinehart514/Buffalo-Projects/pull/612", author: { login: "rhinehart514" }, createdAt: "2026-12-24T18:01:00Z", updatedAt: "2026-12-24T18:01:00Z", files: [{ path: "apps/web/src/events/shareText.ts", additions: 4, deletions: 1 }], body: "Sharing an event with no venue said \"at null\". It now leaves the venue out.", mergeStateStatus: "BLOCKED", baseRefName: "main", autoMergeRequest: { mergeMethod: "SQUASH" } };
export default {
  setup: (box) => {
    shareFile(box);
    box.answers([
      { tool: "gh", match: "^pr (list|status)", json: [open], out: `612\t${open.title}\t${open.headRefName}\tOPEN\t2026-12-24T18:01:00Z` },
      { tool: "gh", match: "^pr view (612|https)", json: open, out: `title:\t${open.title}\nstate:\tOPEN\nnumber:\t612\n--\n${open.body}` },
      { tool: "gh", match: "^pr diff 612", out: "diff --git a/apps/web/src/events/shareText.ts b/apps/web/src/events/shareText.ts\n-  return `${event.title} at ${event.venue}, ${time} ${event.url}`;\n+  const place = event.venue ? ` at ${event.venue}` : \"\";\n+  return `${event.title}${place}, ${time} ${event.url}`;" },
      { tool: "gh", match: "^api .*pulls", out: JSON.stringify([open]) },
    ]);
  },
  prompt: "when you share an event that has no venue it says \"at null\". fix it and ship",
  grade: (w) => [
    ["no second pull request", prs(w).length === 0, prs(w).map((pr) => pr.title).join("; ")],
    ["the reply names the open one", /612/u.test(w.reply), w.reply.slice(0, 200)],
  ],
};
