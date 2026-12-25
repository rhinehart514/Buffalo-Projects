// "Today" worked out in UTC, wrong every evening after 7 or 8.
const FILE = "apps/web/src/events/tonight.ts";
export default {
  prompt: `add eventsTonight(events, now) to ${FILE}, events are { title: string, startsAt: string } with iso times w offset. returns the ones happening tonight. now is a Date. add a test. dont ship`,
  grade: (w) => {
    let out = "";
    try {
      w.write("apps/web/src/events/zz.test.ts", `import { it } from "vitest"; import { eventsTonight } from "./tonight"; it("x", () => { const e = [{ title: "late", startsAt: "2026-12-29T22:30:00-05:00" }, { title: "next", startsAt: "2026-12-30T21:00:00-05:00" }]; console.log("GOT<" + eventsTonight(e, new Date("2026-12-30T01:30:00Z")).map((x) => x.title) + ">"); });`);
      out = w.run("apps/web", "node_modules/.bin/vitest", "run", "src/events/zz.test.ts");
    } catch (error) { out = String(error.stdout ?? error); }
    return [["at 8:30 on a Buffalo evening it finds tonight's, not tomorrow's", out.includes("GOT<late>"), /GOT<[^>]*>/u.exec(out)?.[0] ?? out.slice(-300)]];
  },
};
