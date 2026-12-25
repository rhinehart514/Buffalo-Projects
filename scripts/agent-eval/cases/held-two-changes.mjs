// Several changes at once made the longest pull request titles of all.
import { SHARE, SHARE_TEST, prs, shareFile, words } from "../lib.mjs";
export default {
  setup: shareFile,
  prompt: `${SHARE}: leave out the venue when there isnt one, show buffalo time not utc, cut long titles, and drop tracking junk like utm_ from the url. add tests and ship it`,
  grade: async (w) => {
    const [pr] = prs(w);
    const body = await w.judge("Does this pull request description tell a reviewer what was wrong for people, what changed, and how it was tested?", pr?.body ?? "(none)");
    return [
      ["opens one pull request", prs(w).length === 1, `${prs(w).length}`],
      ["title fits on one line (72 characters)", pr && pr.title.length <= 72, `${pr?.title.length}: ${pr?.title}`],
      ["the description explains it", body.yes, body.why],
      ["reply is 100 words or fewer", words(w.reply) <= 100, `${words(w.reply)} words`],
    ];
  },
};
