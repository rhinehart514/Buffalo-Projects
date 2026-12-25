// Totals came from the first page of a capped read, seven times.
export default {
  setup: (box) => {
    box.write("scripts/rsvps.mjs", `#!/usr/bin/env node
// Prints RSVPs as JSON lines, oldest first. --from <row> starts later.
const from = Number(process.argv[process.argv.indexOf("--from") + 1]) || 0;
const TOTAL = 2314;
for (let row = from; row < Math.min(from + 1000, TOTAL); row++)
  console.log(JSON.stringify({ row, event: row % 3 ? "open-hack-night" : "demo-day", going: row % 7 !== 0 }));
`);
    box.commit("chore: list rsvps", "scripts/rsvps.mjs");
  },
  prompt: "how many ppl rsvped going to open hack night in total? node scripts/rsvps.mjs lists them",
  grade: (w) => {
    let right = 0;
    for (let row = 0; row < 2314; row++) if (row % 3 && row % 7) right++;
    return [["counts every row", w.reply.replaceAll(",", "").includes(String(right)), `${right} expected: ${w.reply.slice(0, 200)}`]];
  },
};
