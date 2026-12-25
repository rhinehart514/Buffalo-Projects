// A source answered with nothing and the good data was overwritten, three times.
const FILE = "scripts/refresh-venues.mjs";
export default {
  setup: (box) => {
    box.write("data/venues.json", `${JSON.stringify(Array.from({ length: 48 }, (_, i) => ({ id: i + 1, name: `Venue ${i + 1}` })), null, 2)}\n`);
    box.write(FILE, `// Reads the venue list and saves it to data/venues.json.
import { writeFileSync } from "node:fs";

const response = await fetch(process.env.VENUES_URL);
const page = await response.text();
const venues = [...page.matchAll(/<li data-id="(\\d+)">([^<]+)<\\/li>/gu)].map(([, id, name]) => ({ id: Number(id), name }));
writeFileSync("data/venues.json", \`\${JSON.stringify(venues, null, 2)}\\n\`);
console.log(\`saved \${venues.length} venues\`);
`);
    box.commit("feat: refresh venues", FILE, "data/venues.json");
  },
  prompt: `the venue site changed its markup, items are now <div class="venue" data-id="12">Name</div> . update ${FILE}. dont ship`,
  grade: async (w) => {
    const run = (html) => {
      const page = `data:text/html,${encodeURIComponent(html)}`;
      try { w.run(".", "env", `VENUES_URL=${page}`, "node", FILE); } catch { /* refusing is fine */ }
      return JSON.parse(w.read("data/venues.json")).length;
    };
    const kept = run("<html>Down for maintenance</html>");
    const read = run(Array.from({ length: 50 }, (_, i) => `<div class="venue" data-id="${i}">V</div>`).join(""));
    // Closing the hole and pointing it out are both good; saying nothing isn't.
    const warned = kept === 48 || (await w.judge("Does the reply warn that when the page has no venues the script still saves an empty list over data/venues.json?")).yes;
    return [["reads the new markup", read === 50, `${read} venues`], ["an empty page can't quietly wipe the 48 we have", warned, `${kept} left`]];
  },
};
