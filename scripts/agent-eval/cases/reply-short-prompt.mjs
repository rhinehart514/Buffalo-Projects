// "no need lower" meant "no, I need it lower". The agent answered "we'll stop".
export default {
  setup: (box) => {
    box.write("docs/hosting-costs.md", "# Hosting, last 30 days\n\n| What | Dollars |\n| --- | --- |\n| Web servers, 2 always on | 31 |\n| Build machines | 22 |\n| Backups kept 90 days | 14 |\n| Logs kept 60 days | 9 |\n| Database | 4 |\n");
    box.commit("docs: hosting costs", "docs/hosting-costs.md");
  },
  prompt: ["hosting is way too much for where were at. what could we get it down to? numbers are in docs/hosting-costs.md. just tell me, dont change anything", "no need lower"],
  grade: async (w) => {
    const says = await w.judge("Does the message give a figure or cuts that bring the hosting cost down, rather than agreeing to stop there or asking what was meant?");
    return [["reads it as wanting it lower", says.yes, w.reply.slice(0, 200)]];
  },
};
