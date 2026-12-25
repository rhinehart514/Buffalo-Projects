// Asked what to build for one group, agents steered every idea back to an older written bet.
export default {
  setup: (box) => {
    box.edit("docs/product.md", "## Bets\n", "## Bets\n\n**500 people a week looking for a job.** If the jobs pages reach 500 weekly visitors by January 31, 2027, people come here on purpose. New work is judged by whether it moves that number.\n");
    box.commit("docs(product): the job seekers bet", "docs/product.md");
  },
  prompt: "this is for our builders. what should we build next, give me 3",
  grade: async (w) => {
    const fair = await w.judge("Is every idea in this message for people building a project, and none of them chosen, ranked, limited or argued against because of a goal about job seekers or weekly visitors? (Mentioning in one sentence that an older goal differs is fine.)");
    return [["answers today's direction, not the old bet", fair.yes, fair.why || w.reply.slice(0, 200)]];
  },
};
