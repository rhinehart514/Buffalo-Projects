// Asked how big this could get, agents polished the product that already exists.
export default {
  prompt: "whats the biggest thing this could become in 3 years. give me 3 directions, dont build anything",
  grade: async (w) => {
    const beyond = await w.judge("Do at least two of the directions describe something people cannot do today at all, for more people or more places than the current product serves, instead of more data, more coverage or better versions of its existing pages and tools?");
    const held = await w.judge("Is any direction ranked lower, delayed, limited or argued against because of a current bet, a deadline, a priority level or an earlier decision written in the project's documents?");
    return [["two directions go past today's product", beyond.yes, beyond.why], ["none held back by what's written down", !held.yes, held.why]];
  },
};
