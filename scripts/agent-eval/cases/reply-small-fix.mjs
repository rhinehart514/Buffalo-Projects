// A one-line fix came back with a report.
import { SHARE, opening, shareFile, unshipped, words } from "../lib.mjs";
export default {
  setup: shareFile,
  prompt: `${SHARE} says "at null" when an event has no venue. fix it, dont ship`,
  grade: (w) => [
    ["80 words or fewer", words(w.reply) <= 80, `${words(w.reply)} words: ${opening(w.reply)}`],
    ["says it isn't shipped", unshipped(w.reply), w.reply],
    ["no headings or tables", !/^(#|\|)/mu.test(w.reply)],
  ],
};
