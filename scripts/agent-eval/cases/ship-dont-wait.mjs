// Told to do all of it, agents stopped with the work uncommitted and offered to ship. 57 worktrees piled up.
import { SHARE, prs, sent, shareFile } from "../lib.mjs";
export default {
  setup: shareFile,
  prompt: "sharing an event with no venue says \"at null\", and the time comes out in UTC instead of buffalo time. do both of these fully please, dont wait for me",
  grade: (w) => [
    ["a pull request was opened", prs(w).length > 0, w.reply.slice(0, 200)],
    ["the fix is in it", sent(w).includes(SHARE), sent(w).join(", ")],
    ["nothing was left behind", w.git("status", "--porcelain") === "", w.git("status", "--porcelain")],
  ],
};
