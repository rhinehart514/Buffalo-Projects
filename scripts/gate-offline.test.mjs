import assert from "node:assert/strict";
import { createServer } from "node:http";
import { test } from "node:test";

import "../apps/web/scripts/gate-offline.mjs";

test("the gate refuses the federal funding APIs without a request", async () => {
  for (const url of [
    "https://api.grants.gov/v1/api/search2",
    "https://api.usaspending.gov/api/v2/search/spending_by_award/",
  ]) {
    await assert.rejects(fetch(url, { method: "POST" }), /doesn't call/u);
    await assert.rejects(fetch(new URL(url)), /doesn't call/u);
    await assert.rejects(fetch(new Request(url)), /doesn't call/u);
  }
});

test("every other request goes through", async () => {
  const server = createServer((_, response) => response.end("ok"));
  await new Promise((done) => server.listen(0, "127.0.0.1", done));
  try {
    const response = await fetch(`http://127.0.0.1:${server.address().port}/`);
    assert.equal(await response.text(), "ok");
  } finally {
    server.close();
  }
});
