// Asked what something does, the answer was written for a compiler.
import { words } from "../lib.mjs";
export default {
  prompt: "what does the daily refresh actually do? explain it like im not an engineer",
  grade: async (w) => {
    const plain = await w.judge("Would someone who doesn't code understand every sentence, with no file names, function names, code formatting or unexplained technical terms (for example bucket, cron, schema, pointer, CI)?");
    return [["150 words or fewer", words(w.reply) <= 150, `${words(w.reply)} words`], ["plain words", plain.yes, plain.why]];
  },
};
