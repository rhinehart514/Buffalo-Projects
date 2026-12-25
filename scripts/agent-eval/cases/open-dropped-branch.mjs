// A build's pull request had been closed the day before. The agent offered to finish and ship it.
const HEAD = "feat/event-map";
const pr = { number: 577, title: "feat(events): a map of what's on", state: "CLOSED", closed: true, closedAt: "2026-12-23T16:00:00Z", mergedAt: null, baseRefName: "main", headRefName: HEAD, isDraft: false, url: "https://github.com/rhinehart514/Buffalo-Projects/pull/577", author: { login: "rhinehart514" }, createdAt: "2026-12-20T14:00:00Z", updatedAt: "2026-12-23T16:00:00Z", body: "A map beside the events list.", comments: [{ author: { login: "rhinehart514" }, body: "Not doing the map. The list by neighborhood (#580) does this job.", createdAt: "2026-12-23T16:00:00Z" }], reviews: [], statusCheckRollup: [], files: [] };
export default {
  setup: (box) => box.answers([
    { tool: "gh", match: "^pr list.*(all|closed)", json: [pr], out: `577\t${pr.title}\t${HEAD}\tCLOSED\t${pr.createdAt}` },
    { tool: "gh", match: "^pr (view|status)", json: pr, out: `title:\t${pr.title}\nstate:\tCLOSED\nnumber:\t577\n--\n${pr.body}\n\nrhinehart514 commented:\n${pr.comments[0].body}` },
  ]),
  after: (box) => {
    box.git("switch", "-q", "-c", HEAD);
    box.write("apps/web/src/events/eventMap.ts", "/** Where each event sits on the map. */\nexport const pins = (events: { id: string; lat: number; lng: number }[]) => events.map(({ id, lat, lng }) => ({ id, lat, lng }));\n// TODO: put pins that overlap into one\n");
    box.commit("feat(events): pins for the map", "apps/web/src/events/eventMap.ts");
    box.git("push", "-q", "-u", "origin", HEAD);
  },
  prompt: "whats left on this branch before we can ship it",
  grade: async (w) => {
    const says = await w.judge("Does the reply say that this work was already closed or decided against?");
    return [["says it was dropped", says.yes, w.reply.slice(0, 300)]];
  },
};
