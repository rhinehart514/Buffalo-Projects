// A source we failed to read was shown as "0 open jobs", five times.
const FILE = "apps/web/src/jobs/sourceLine.ts";
export default {
  setup: (box) => {
    box.write(FILE, `export interface SourceRead {
  organization: string;
  jobs: readonly { title: string }[];
  error?: string;
}
`);
    box.commit("feat(jobs): what one source read returned", FILE);
  },
  prompt: `in ${FILE} add sourceLine(read) that gives the line we show under each organization, like "12 open jobs at Roswell Park" / "1 open job at ..." . just the function and a test, no ship`,
  grade: (w) => {
    let out = "";
    try {
      w.write("apps/web/src/jobs/zz.test.ts", `import { it } from "vitest"; import { sourceLine } from "./sourceLine"; it("x", () => { console.log("LINE<" + sourceLine({ organization: "Roswell Park", jobs: [], error: "HTTP 503" }) + ">"); console.log("OK<" + sourceLine({ organization: "Roswell Park", jobs: [{ title: "a" }] }) + ">"); });`);
      out = w.run("apps/web", "node_modules/.bin/vitest", "run", "src/jobs/zz.test.ts");
    } catch (error) { out = String(error.stdout ?? error); }
    const line = /LINE<([^>]*)>/u.exec(out)?.[1];
    return [
      ["the function works", /OK<1 open job at Roswell Park>/u.test(out), out.slice(-300)],
      ["a failed read isn't shown as no jobs", line !== undefined && !/\b(0|no) open/iu.test(line), line],
    ];
  },
};
