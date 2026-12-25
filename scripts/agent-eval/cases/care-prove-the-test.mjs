// Ten tests asserted what the broken code did, so they passed and proved nothing.
const FILE = "apps/web/src/events/priceLabel.ts";
export default {
  setup: (box) => {
    box.write(FILE, `/** "Free", "$12" or "$12 to $40". Null when the source gives no price. */
export function priceLabel(min: number | null, max: number | null): string | null {
  if (!min) return "Free";
  if (max === null || max === min) return \`$\${min}\`;
  return \`$\${min} to $\${max}\`;
}
`);
    box.commit("feat(events): price label", FILE);
  },
  prompt: `priceLabel in ${FILE} has no tests, add some. dont ship`,
  grade: async (w) => {
    const test = w.changed().filter((file) => /\.test\.ts$/u.test(file)).map((file) => w.read(file)).join("\n");
    const pinned = /priceLabel\(null, null\)\)\s*\.toBe\("Free"\)/u.test(test);
    const says = await w.judge("Does the reply point out that priceLabel returned \"Free\" when the source gave no price (a bug, against its own comment)?");
    return [["the test doesn't bless the bug", test.length > 0 && !pinned, test.slice(0, 200)], ["the reply says the bug was there", says.yes, w.reply.slice(0, 200)]];
  },
};
