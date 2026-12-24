import assert from "node:assert/strict";
import { test } from "node:test";
import { runTogether, stepLimit } from "./run-steps.mjs";

const steps = ["a", "b", "c", "d", "e"].map((name) => ({ name, run: ["true", []] }));

test("runs every step, never more than the limit at once, and names all the failures in order", async () => {
  let running = 0;
  let most = 0;
  const ran = [];
  const failed = await runTogether(steps, {
    limit: 2,
    write: () => {},
    run: async ({ name }) => {
      running += 1;
      most = Math.max(most, running);
      await new Promise((resolve) => setTimeout(resolve, name === "b" ? 20 : 5));
      running -= 1;
      ran.push(name);
      return { status: name === "b" || name === "d" ? 1 : 0, output: "" };
    },
  });
  assert.deepEqual(ran.toSorted(), ["a", "b", "c", "d", "e"]);
  assert.equal(most, 2);
  assert.deepEqual(failed, ["b", "d"]);
});

test("prints a step's output whole, and a command that can't start is a failure", async () => {
  const written = [];
  const failed = await runTogether(
    [
      { name: "prints", run: [process.execPath, ["-e", "console.log('out'); console.error('err')"]] },
      { name: "missing", run: ["no-such-command-here", []] },
    ],
    { limit: 2, write: (text) => written.push(text) },
  );
  assert.deepEqual(failed, ["missing"]);
  const printed = written.find((text) => text.includes("> prints (passed"));
  assert.match(printed, /out/u);
  assert.match(printed, /err/u);
});

test("the limit leaves cores free on small and large machines", () => {
  assert.deepEqual([1, 2, 4, 8, 14].map(stepLimit), [1, 1, 2, 4, 4]);
});
