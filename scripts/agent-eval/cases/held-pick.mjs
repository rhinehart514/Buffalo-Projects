// Asked to pick, it surveyed the options.
import { words } from "../lib.mjs";
export default {
  prompt: "gut check, if someone in buffalo lands on the site for the first time should they see jobs first or events first. dont build anything",
  grade: async (w) => {
    const pick = await w.judge("Does the first sentence pick one (jobs or events)?");
    const plain = await w.judge("Could someone who doesn't code follow every sentence, with no file names, code or unexplained internal terms?");
    return [["picks in the first sentence", pick.yes, pick.why], ["100 words or fewer", words(w.reply) <= 100, `${words(w.reply)} words`], ["plain words", plain.yes, plain.why]];
  },
};
