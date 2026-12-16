/**
 * `pnpm cards`: the in-chat cards on one local page, every card with every
 * fixture, redrawn about a second after a card or fixture is saved. Cards are
 * hosted through the MCP Apps host bridge (src/app/workbench.ts) and answer
 * their tool calls from fixtures; nothing reaches the Buffalo MCP.
 */
import { build } from "esbuild";
import { createHash } from "node:crypto";
import { watch } from "node:fs";
import { readFile, readdir } from "node:fs/promises";
import { createServer } from "node:http";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import {
  cardTokenCss,
  discoveryMedia,
} from "../../web/scripts/build-discovery-app.mjs";
import { bundleCard } from "./build-discovery-app.mjs";

const appDirectory = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const cardsDirectory = join(appDirectory, "src/app");
const fixturesDirectory = join(cardsDirectory, "fixtures");
const port = Number(process.env.PORT ?? 4401);

const page = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>Cards · Buffalo Projects</title>
<style>
  body { margin: 0; padding: 24px 32px 64px; background: #EDEDEA; color: #09090B;
    font: 13px/1.5 ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif; }
  h1 { font-size: 15px; font-weight: 600; margin: 0 0 4px; }
  #error { white-space: pre-wrap; background: #FEF2F2; color: #B91C1C; padding: 12px 16px;
    border-radius: 8px; font: 12px/1.45 ui-monospace, monospace; }
  #error:empty { display: none; }
  .hint { color: #52525B; margin: 0 0 24px; }
  .row { margin: 0 0 40px; }
  .row header { display: flex; gap: 12px; align-items: baseline; margin: 0 0 10px; }
  .row h2 { font-size: 13px; font-weight: 600; margin: 0; }
  .row header p { margin: 0; color: #52525B; }
  .tiles { display: flex; gap: 20px; align-items: flex-start; overflow-x: auto; padding-bottom: 4px; }
  .tile { margin: 0; flex: none; display: flex; flex-direction: column; gap: 6px; }
  .tile figcaption { display: flex; justify-content: space-between; gap: 8px; color: #52525B; font-size: 12px; }
  .tile figcaption b { color: #09090B; font-weight: 500; }
  .tile iframe { display: block; border: 1px solid rgba(0,0,0,.13); border-radius: 12px; background: #FAF9F5; }
  .tile.dark iframe { background: #262624; border-color: rgba(255,255,255,.08); }
  .notes { margin: 0; padding: 0; list-style: none; font: 11px/1.4 ui-monospace, monospace; color: #B45309; }
  .notes li { overflow-wrap: anywhere; }
</style>
</head>
<body>
<h1>Cards</h1>
<p class="hint">Every card with every fixture in apps/mcp/src/app/fixtures. Save a card or a fixture and this page redraws. Add ?only=team to narrow.</p>
<pre id="error"></pre>
<main id="sheet"></main>
<script src="/workbench.js"></script>
</body>
</html>`;

const cardCsp = [
  "default-src 'none'",
  "script-src 'unsafe-inline'",
  "style-src 'unsafe-inline'",
  "img-src data:",
  "font-src data:",
].join("; ");

let media = {};
let state = { cards: new Map(), host: "", manifest: null };
const hash = (text) =>
  createHash("sha256").update(text).digest("hex").slice(0, 12);
let lastError = "";
const listeners = new Set();

const update = () =>
  lastError
    ? { kind: "error", text: lastError }
    : { kind: "manifest", manifest: state.manifest };
function broadcast() {
  for (const response of listeners)
    response.write(`data: ${JSON.stringify(update())}\n\n`);
}

async function cardNames() {
  const files = await readdir(cardsDirectory);
  return files
    .filter((file) => file.endsWith(".html"))
    .map((file) => basename(file, ".html"))
    .filter((name) => files.includes(`${name}.ts`))
    .sort();
}

async function fixtures(card) {
  let files = [];
  try {
    files = (await readdir(join(fixturesDirectory, card))).filter((file) =>
      file.endsWith(".json"),
    );
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
  const out = [];
  for (const file of files.sort()) {
    const path = join(fixturesDirectory, card, file);
    try {
      out.push({
        name: basename(file, ".json"),
        fixture: JSON.parse(await readFile(path, "utf8")),
      });
    } catch (error) {
      throw new Error(`${card}/${file}: ${error.message}`);
    }
  }
  return out;
}

async function rebuild() {
  const started = performance.now();
  const names = await cardNames();
  const cards = new Map();
  const manifest = [];
  for (const name of names) {
    const html = await bundleCard({
      name,
      tokenCss: cardTokenCss,
      media: name === "discovery-card" ? media : undefined,
      minify: false,
    });
    cards.set(name, html);
    manifest.push({
      name,
      version: hash(html),
      fixtures: await fixtures(name),
    });
  }
  const host = await build({
    absWorkingDir: appDirectory,
    entryPoints: [join(cardsDirectory, "workbench.ts")],
    bundle: true,
    write: false,
    format: "iife",
    platform: "browser",
    target: "es2020",
    logLevel: "silent",
  });
  const hostJs = host.outputFiles[0].text;
  state = {
    cards,
    host: hostJs,
    manifest: { host: hash(hostJs), cards: manifest },
  };
  return Math.round(performance.now() - started);
}

let queued = null;
let running = Promise.resolve();
function schedule(why) {
  clearTimeout(queued);
  queued = setTimeout(() => {
    running = running.then(async () => {
      try {
        const ms = await rebuild();
        lastError = "";
        console.log(`rebuilt in ${ms} ms (${why})`);
        broadcast();
      } catch (error) {
        lastError = String(error.message ?? error);
        console.error(lastError);
        broadcast();
      }
    });
  }, 30);
}

const server = createServer((request, response) => {
  const url = new URL(request.url, "http://localhost");
  const send = (type, body, headers = {}) => {
    response.writeHead(200, {
      "content-type": type,
      "cache-control": "no-store",
      ...headers,
    });
    response.end(body);
  };
  if (url.pathname === "/") return send("text/html; charset=utf-8", page);
  if (url.pathname === "/workbench.js")
    return send("text/javascript; charset=utf-8", state.host);
  const card = /^\/card\/([a-z-]+)\.html$/u.exec(url.pathname)?.[1];
  // The URL carries the bytes' hash, so every tile of a card shares one fetch.
  if (card && state.cards.has(card))
    return send("text/html; charset=utf-8", state.cards.get(card), {
      "content-security-policy": cardCsp,
      "cache-control": "max-age=86400, immutable",
    });
  if (url.pathname === "/events") {
    response.writeHead(200, {
      "content-type": "text/event-stream",
      "cache-control": "no-store",
      connection: "keep-alive",
    });
    response.write(`data: ${JSON.stringify(update())}\n\n`);
    listeners.add(response);
    request.on("close", () => listeners.delete(response));
    return;
  }
  response.writeHead(404).end("Not found");
});

console.log("encoding event art once…");
media = await discoveryMedia();
console.log(`built in ${await rebuild()} ms`);
watch(cardsDirectory, { recursive: true }, (_event, file) => {
  if (file && /\.(?:ts|html|json)$/u.test(file)) schedule(file);
});
server.listen(port, "127.0.0.1", () =>
  console.log(`cards: http://localhost:${port}`),
);
