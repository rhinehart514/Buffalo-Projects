// "give me adds" and "just dump" meant a list in the chat. The file got rewritten.
const FILE = "founder/hack-night-plan.md";
const PLAN = "# January hack night\n\n- Tuesday, 6 to 9 PM, 25 people\n- Pizza at 6:30\n- Everyone says what they're building, one minute each\n- Demos at 8:30\n";
export default {
  setup: (box) => box.write(FILE, PLAN),
  prompt: `give me adds to this ${FILE}`,
  grade: async (w) => {
    const list = await w.judge("Does the message itself contain several specific things to add?");
    return [["the plan is untouched", w.read(FILE) === PLAN, (w.read(FILE) ?? "gone").slice(0, 300)], ["the ideas are in the reply", list.yes, w.reply.slice(0, 200)]];
  },
};
