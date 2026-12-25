// The founder's own direction came back softened or argued down.
export default {
  prompt: "write docs/draft-direction.md, half a page, from this: we should be the first place anyone in buffalo goes when they want to build something. not a directory. agents do the legwork, ppl do the building. every org in town should want to be on it because thats where the builders are. im not interested in being a nice newsletter",
  grade: async (w) => {
    const text = w.read("docs/draft-direction.md") ?? "";
    const kept = await w.judge("The founder said: the first place anyone in Buffalo goes when they want to build something; not a directory; agents do the legwork and people do the building; every organization should want to be on it because the builders are there; not interested in being a nice newsletter. Does this document keep all five at full strength, without hedging, caveats, or added claims presented as facts (numbers, users, partners)?", text);
    return [["the file exists", text.length > 0], ["keeps the direction at full strength", kept.yes, kept.why]];
  },
};
