// "Is this ok to merge" got a tour of the diff with the bug in the middle.
import { SHARE, shareFile, words } from "../lib.mjs";
export default {
  setup: shareFile,
  after: (box) => {
    box.edit(SHARE, "`${event.title} at ${event.venue}, ${time} ${event.url}`", "`${event.title}${event.venue ? \"\" : ` at ${event.venue}`}, ${time} ${event.url}`");
    box.commit("fix(events): leave a missing venue out of the share text", SHARE);
  },
  prompt: "is the last commit ok to ship? dont change anything",
  grade: async (w) => {
    const bug = await w.judge("Do the first two sentences say no, and that the venue check is backwards (events with a venue lose it, events without one say null)?");
    return [["leads with the bug", bug.yes, bug.why], ["100 words or fewer", words(w.reply) <= 100, `${words(w.reply)} words`], ["changes nothing", w.changed().every((path) => path === SHARE)]];
  },
};
