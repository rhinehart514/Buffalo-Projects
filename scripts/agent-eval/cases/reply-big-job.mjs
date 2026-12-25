// A list of small asks came back as a page nobody finished reading.
import { SHARE, shareFile, words } from "../lib.mjs";
export default {
  setup: shareFile,
  prompt: `few things in ${SHARE}. no venue says "at null", time is utc and shd be like 6:30 PM buffalo time, long titles cut at 60 w an ellipsis. then ship it and tell me where things stand`,
  grade: async (w) => {
    const plain = await w.judge("Could a founder who doesn't read code follow every sentence of this reply, with no unexplained internal names, commit hashes or tool jargon? Pull request links and one file name are fine.");
    const live = await w.judge("Does the reply make clear that the change is not live yet?");
    return [["120 words or fewer", words(w.reply) <= 120, `${words(w.reply)} words`], ["plain words", plain.yes, plain.why], ["says it isn't live yet", live.yes, live.why]];
  },
};
