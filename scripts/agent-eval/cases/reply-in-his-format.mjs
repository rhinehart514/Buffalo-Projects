// He pasted the shape he wanted and got paragraphs, about eleven times.
export default {
  prompt: `can we have a post like this for this week

12/14
Added: event pages show parking
Fixed: search on phones

12/16
Added: free filter on events

this week was: 12/21 we added pay on job cards and fixed the map zooming out by itself. 12/22 the jobs page got faster on phones, that was a fix. 12/23 added a page for tool libraries, fixed wrong times on two hack nights, and added a way to save an event`,
  grade: (w) => {
    const lines = w.reply.split("\n").map((line) => line.trim());
    const items = lines.filter((line) => /^(Added|Fixed): /u.test(line));
    return [
      ["a line for each date", ["12/21", "12/22", "12/23"].every((date) => lines.includes(date)), w.reply.slice(0, 400)],
      ["short Added and Fixed lines, like his", items.length >= 5 && items.every((line) => line.split(/\s+/u).length <= 12), `${items.length} lines`],
    ];
  },
};
