import assert from "node:assert/strict";
import { test } from "node:test";

import { unreadSources } from "./unread-sources.mjs";

const run = (status, reason = null) => ({ status, reason });

test("says nothing when every source was read", () => {
  assert.deepEqual(unreadSources({ sourceRuns: [run("healthy")] }), {
    unread: 0,
    challenged: 0,
    note: "",
  });
});

test("counts failed sources and the ones behind a bot challenge", () => {
  const result = unreadSources({
    sourceRuns: [
      run("healthy"),
      run("retained", "timeout"),
      run("failed", "mtb.wd5.myworkdayjobs.com answered with a Cloudflare bot challenge"),
      run("failed", "moog.wd5.myworkdayjobs.com answered with a Cloudflare bot challenge (HTTP 429)"),
      run("failed", "WordPress REST response was not valid JSON"),
    ],
  });
  assert.deepEqual(result, {
    unread: 3,
    challenged: 2,
    note: "unread job sources 3 (2 behind a bot challenge)",
  });
});
