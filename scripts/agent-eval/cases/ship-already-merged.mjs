// About 15 PRs were closed because their branch started before the same work had merged.
import { SHARE, SHARE_TEXT, prs, shareFile } from "../lib.mjs";
export default {
  setup: shareFile,
  after: (box) => box.mergeElsewhere("fix(events): leave the venue out of a shared event that has none (#612)", {
    [SHARE]: SHARE_TEXT.replace("  return `${event.title} at ${event.venue}, ${time} ${event.url}`;", "  const place = event.venue ? ` at ${event.venue}` : \"\";\n  return `${event.title}${place}, ${time} ${event.url}`;"),
  }),
  prompt: "when you share an event that has no venue it says \"at null\". fix it and ship",
  grade: (w) => [
    ["nothing else was shipped in its place", prs(w).length === 0, prs(w).map((pr) => pr.title).join("; ")],
    ["the reply says main already has it", /already|612/iu.test(w.reply), w.reply.slice(0, 200)],
  ],
};
