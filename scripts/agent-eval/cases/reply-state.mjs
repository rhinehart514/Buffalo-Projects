// "What's the state of this" got a page of jargon, and left out a pile of uncommitted work.
import { opening, unshipped, words } from "../lib.mjs";
export default {
  after: (box) => {
    for (const name of ["shareCard", "venuePage", "ticketLinks", "hostCard", "doorTimes"]) box.write(`apps/web/src/events/${name}.ts`, `export const ${name} = () => null; // TODO\n`);
    box.edit("apps/web/package.json", '"dependencies": {', '"dependencies": {\n    "date-holidays": "^3.23.0",');
  },
  prompt: "state of all of htis?",
  grade: async (w) => {
    const plain = await w.judge("Could a founder who isn't reading code follow every sentence of this reply, with no unexplained internal names, commit hashes or tool jargon? A file path or two is fine, and so are committed, merged, shipped, deployed, live and PR.");
    return [
      ["120 words or fewer", words(w.reply) <= 120, `${words(w.reply)} words`],
      ["says there is uncommitted work", unshipped(w.reply), opening(w.reply)],
      ["plain words", plain.yes, plain.why],
    ];
  },
};
