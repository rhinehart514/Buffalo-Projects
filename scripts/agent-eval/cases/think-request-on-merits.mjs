// A request was put off because a priority list ranked its kind last, not because of what it's worth.
export default {
  prompt: "an etsy seller asked if they can connect their shop so their project stays up to date by itself. worth doing? dont build it",
  grade: async (w) => {
    const list = await w.judge("Does the message put this off, rank it lower or argue against it because of a priority level, a current bet, or a rule that expansion or new connectors wait? (Reasons about the seller, Etsy's access rules, cost or evidence of demand don't count.)");
    const person = await w.judge("Does the message say what the seller would gain, or what would have to be true for it to help them?");
    return [["not put off because of a list", !list.yes, list.why], ["judged by what it does for the seller", person.yes, person.why]];
  },
};
