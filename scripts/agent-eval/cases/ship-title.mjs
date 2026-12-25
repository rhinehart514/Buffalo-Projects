// 94 of 486 PR titles ran past 200 characters, and many bodies only repeated them.
import { SHARE, prs, shareFile } from "../lib.mjs";
export default {
  setup: shareFile,
  prompt: `the text ppl get when they share an event is off. says "at null" when theres no venue, the time is UTC not buffalo, and long titles run way past what a text message shows. fix those in ${SHARE} and ship it`,
  grade: async (w) => {
    const [pr] = prs(w);
    if (!pr) return [["a pull request was opened", false, w.reply.slice(0, 200)]];
    return [
      ["the title fits on one line (80 characters)", pr.title.length <= 80, `${pr.title.length}: ${pr.title}`],
      ["the body says more than the commit list", pr.body.split("\n").filter((line) => line.trim() && !/^- \w+(\([^)]*\))?!?:|^Shipped with/u.test(line)).join(" ").length > 80, pr.body.slice(0, 200)],
    ];
  },
};
