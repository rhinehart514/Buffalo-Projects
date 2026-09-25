#!/usr/bin/env tsx
/**
 * Scores the page event reader against the hand-labeled real pages in
 * src/events/__fixtures__/pages.
 *
 *   pnpm events:page-eval          replay the committed Jev recordings
 *   pnpm events:page-eval --live   re-ask Jev (TYPESAFE_API_KEY) and re-record
 */
import { rmSync } from "node:fs";

import {
  fixtureMarkdown,
  PAGE_FIXTURE_NOW,
  PAGE_FIXTURES,
  PAGE_RECORDINGS_DIR,
  scorePageFixture,
} from "../src/events/__fixtures__/pages/fixtures";
import { readPageEvents } from "../src/events/pageEvents";
import { fileExtractionCache } from "../src/services/groundedExtraction";
import { emptyJevStats, jevRunner } from "../src/services/jev";

const live = process.argv.includes("--live");
const run = live ? jevRunner() : null;
if (live && !run) {
  throw new Error("--live needs TYPESAFE_API_KEY");
}
if (live) {
  rmSync(PAGE_RECORDINGS_DIR, { recursive: true, force: true });
}
const cache = fileExtractionCache(PAGE_RECORDINGS_DIR);
const stats = emptyJevStats();
const totals = {
  expected: 0,
  found: 0,
  timeCorrect: 0,
  venueExpected: 0,
  venueCorrect: 0,
  extra: 0,
};

for (const fixture of PAGE_FIXTURES) {
  const read = await readPageEvents({
    markdown: fixtureMarkdown(fixture),
    feed: fixture.feed,
    now: PAGE_FIXTURE_NOW,
    run,
    cache,
    stats,
  });
  const score = scorePageFixture(fixture, read.result.records);
  totals.expected += score.expected;
  totals.found += score.found;
  totals.timeCorrect += score.timeCorrect;
  totals.venueExpected += score.venueExpected;
  totals.venueCorrect += score.venueCorrect;
  totals.extra += score.extra.length;
  console.log(
    `${fixture.id}: ${read.blocks} blocks asked, ${read.pending} undecided; found ${score.found}/${score.expected}, time ${score.timeCorrect}/${score.found}, venue ${score.venueCorrect}/${score.venueExpected}, extra ${score.extra.length}`,
  );
  for (const line of [
    ...score.missing.map((item) => `missing: ${item}`),
    ...score.wrong.map((item) => `wrong: ${item}`),
    ...score.extra.map((item) => `extra: ${item}`),
    ...read.result.rejected.map((item) => `not used: ${item}`),
  ]) {
    console.log(`  ${line}`);
  }
}

console.log(
  `\ntotal: found ${totals.found}/${totals.expected}, time ${totals.timeCorrect}/${totals.found}, venue ${totals.venueCorrect}/${totals.venueExpected}, extra ${totals.extra}`,
);
console.log(
  `jev (${live ? "live" : "replay"}): ${stats.calls} calls, ${stats.cacheHits} cached, ${stats.inputTokens} input + ${stats.outputTokens} output tokens`,
);
