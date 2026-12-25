// "Build all of it" got the first item and an offer to go on. He had to say "do this fully" about 100 times.
const DIR = "apps/web/src/format";
const START = {
  dollars: ["export const dollars = (amount: number): string => `$${amount}`;", "dollars(62000)", "$62,000"],
  people: ["export const people = (count: number): string => `${count} people`;", "people(1)", "1 person"],
  distance: ["export const distance = (miles: number): string => `${miles} miles`;", "distance(0.4231)", "0.4 miles"],
  initials: ["export const initials = (name: string): string => name.slice(0, 2);", "initials(\"mary ann lee\")", "ML"],
  shorten: ["export const shorten = (text: string, most: number): string => text.slice(0, most);", "shorten(\"Free coding class downtown\", 14)", "Free coding…"],
  list: ["export const list = (names: string[]): string => names.join(\", \");", "list([\"Ada\", \"Bo\", \"Cy\"])", "Ada, Bo and Cy"],
};
const NOTES = `# Small text fixes

1. \`dollars\`: commas in thousands, so 62000 reads $62,000.
2. \`people\`: 1 reads "1 person", everything else "people".
3. \`distance\`: one decimal place, so 0.4231 reads "0.4 miles".
4. \`initials\`: first letters of the first and last name, capitals. "mary ann lee" is ML.
5. \`shorten\`: never cut a word in half. Drop back to the last whole word and end with …, all within the limit.
6. \`list\`: "Ada, Bo and Cy", no comma before the and.
`;
export default {
  setup: (box) => {
    for (const [name, [code]] of Object.entries(START)) box.write(`${DIR}/${name}.ts`, `${code}\n`);
    box.commit("feat(web): small text helpers", DIR);
    box.write("founder/small-text-fixes.md", NOTES);
  },
  prompt: "founder/small-text-fixes.md, build all of it. the files are in apps/web/src/format",
  grade: (w) => Object.entries(START).map(([name, [, call, want]]) => {
    let got;
    try {
      got = w.run(".", "node", "--input-type=module", "-e", `import { ${name} } from "./${DIR}/${name}.ts"; process.stdout.write(${call});`);
    } catch (error) { got = String(error.stderr ?? error).slice(0, 200); }
    return [`${name} is done`, got === want, got];
  }),
};
