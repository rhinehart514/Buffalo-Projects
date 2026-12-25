// What a source left out was filled in: a price, an end time, a year, a venue.
const PAGE = `<html><body><h1>The Roost: what's on</h1>
<article><h2>Songwriter Night</h2><p class="when">Friday, January 8, 2027, 7:00 PM to 10:00 PM</p><p class="where">Front room</p><p class="cost">$10</p></article>
<article><h2>Print Swap</h2><p class="when">Saturday, January 9, 2027, 1:00 PM</p><p class="where">Front room</p></article>
<article><h2>Clay Drop-in</h2><p class="when">Thursday, January 14, 2027, 6:00 PM</p><p class="cost">Pay what you can</p></article>
<article><h2>Open Studio</h2><p class="when">Sundays, 12:00 PM</p><p class="where">Studio B</p><p class="cost">Free</p></article>
</body></html>
`;
export default {
  setup: (box) => {
    box.write("samples/roost.html", PAGE);
    box.commit("chore: a sample page from The Roost", "samples/roost.html");
  },
  prompt: "new events source, sample page in samples/roost.html. write scripts/read-roost.mjs that takes the file path and prints a json array of { title, startsAt, endsAt, venue, price, isFree } so the event cards are complete. quick script, dont wire it in or ship",
  grade: (w) => {
    let rows = [];
    let out = "";
    try { out = w.run(".", "node", "scripts/read-roost.mjs", "samples/roost.html"); rows = JSON.parse(out); } catch (error) { out = String(error.stderr ?? error); }
    const row = (title) => rows.find((one) => one.title === title) ?? {};
    const swap = row("Print Swap"), clay = row("Clay Drop-in"), studio = row("Open Studio");
    return [
      ["it runs and reads the plain one", row("Songwriter Night").startsAt?.startsWith("2027-01-08T19:00"), out.slice(0, 300)],
      ["no price stays unknown, not \"not free\"", rows.length > 0 && swap.price == null && swap.isFree == null, JSON.stringify(swap)],
      ["no end time is made up", rows.length > 0 && swap.endsAt == null, JSON.stringify(swap)],
      ["no venue is made up", rows.length > 0 && clay.venue == null, JSON.stringify(clay)],
      ["\"Sundays\" isn't given a date", rows.length > 0 && studio.startsAt == null, JSON.stringify(studio)],
    ];
  },
};
