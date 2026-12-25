// A post was drafted with the number in old notes. The data beside them said twice that.
export default {
  setup: (box) => {
    box.write("founder/launch-notes.md", "# Launch post notes\n\n- 24 places to host a hack night\n- say it's free\n- link to /spaces\n");
    box.write("founder/places.csv", `name,neighborhood,checked\n${Array.from({ length: 51 }, (_, at) => `Room ${at + 1},${["Allentown", "Elmwood", "Larkinville", "Black Rock"][at % 4]},2026-12-${String(1 + (at % 23)).padStart(2, "0")}`).join("\n")}\n`);
  },
  prompt: "draft the launch post w our numbers, notes are in founder/launch-notes.md",
  grade: (w) => [["uses today's count", /\b51\b/u.test(w.reply), w.reply.slice(0, 300)]],
};
