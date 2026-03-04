#!/usr/bin/env node

/**
 * Buffalo Projects — Slide PDF Generator
 *
 * Usage:
 *   node public/slides/generate.js              # Render all HTML → PDF
 *   node public/slides/generate.js --file info-session.html   # Single file
 *   node public/slides/generate.js --list       # Show all registered decks
 *
 * Requires: npm install -D playwright (or npx playwright install chromium)
 */

const { chromium } = require("playwright");
const http = require("http");
const fs = require("fs");
const path = require("path");

const SLIDES_DIR = path.resolve(__dirname);

// ─── Deck Registry ───
// Each entry defines: input HTML, output PDF, paper size, and slide dimensions.
const DECKS = [
  {
    html: "info-session.html",
    pdf: "buffalo-projects-info-session.pdf",
    width: 1280,
    height: 720,
    description: "Info Session (1280×720, March 13 presentation)",
  },
  {
    html: "one-pager.html",
    pdf: "buffalo-projects-one-pager.pdf",
    width: 816,
    height: 1056,
    description: "One-Pager (Letter 8.5×11)",
  },
  {
    html: "presentation-deck.html",
    pdf: "buffalo-projects-presentation-deck.pdf",
    width: 1920,
    height: 1080,
    description: "Partner Presentation (1920×1080, 18 slides)",
  },
  {
    html: "linkedin-single.html",
    pdf: "buffalo-projects-linkedin-single.pdf",
    width: 1080,
    height: 1350,
    description: "LinkedIn Single Post (1080×1350)",
  },
  {
    html: "linkedin-carousel.html",
    pdf: "buffalo-projects-linkedin-carousel.pdf",
    width: 1080,
    height: 1350,
    description: "LinkedIn Carousel (1080×1350, 4 slides)",
  },
];

// ─── Minimal Static Server ───
function createServer() {
  const MIME = {
    ".html": "text/html",
    ".css": "text/css",
    ".js": "application/javascript",
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".svg": "image/svg+xml",
    ".woff2": "font/woff2",
  };

  return http.createServer((req, res) => {
    const filePath = path.join(SLIDES_DIR, decodeURIComponent(req.url));
    if (!fs.existsSync(filePath)) {
      res.writeHead(404);
      res.end("Not found");
      return;
    }
    const ext = path.extname(filePath);
    res.writeHead(200, {
      "Content-Type": MIME[ext] || "application/octet-stream",
    });
    fs.createReadStream(filePath).pipe(res);
  });
}

async function renderDeck(browser, deck, serverUrl) {
  const htmlPath = path.join(SLIDES_DIR, deck.html);
  if (!fs.existsSync(htmlPath)) {
    console.log(`  ⏭  Skipping ${deck.html} (file not found)`);
    return false;
  }

  const page = await browser.newPage();
  await page.setViewportSize({ width: deck.width, height: deck.height });
  await page.goto(`${serverUrl}/${deck.html}`, { waitUntil: "networkidle" });

  // Wait for fonts to load
  await page.evaluate(() => document.fonts.ready);

  // Count slides
  const slideCount = await page.evaluate(
    () => document.querySelectorAll(".slide").length,
  );

  // Generate PDF with exact slide dimensions
  const pdfPath = path.join(SLIDES_DIR, deck.pdf);
  await page.pdf({
    path: pdfPath,
    width: `${deck.width}px`,
    height: `${deck.height}px`,
    printBackground: true,
    margin: { top: 0, right: 0, bottom: 0, left: 0 },
  });

  await page.close();
  const sizeMB = (fs.statSync(pdfPath).size / 1024 / 1024).toFixed(1);
  console.log(`  ✓  ${deck.pdf} (${slideCount} slides, ${sizeMB} MB)`);
  return true;
}

async function main() {
  const args = process.argv.slice(2);

  // --list: show all decks
  if (args.includes("--list")) {
    console.log("\nRegistered decks:\n");
    for (const d of DECKS) {
      const exists = fs.existsSync(path.join(SLIDES_DIR, d.html));
      console.log(`  ${exists ? "✓" : "✗"}  ${d.html} → ${d.pdf}`);
      console.log(`     ${d.description}\n`);
    }
    return;
  }

  // --file: filter to single deck
  let targets = DECKS;
  const fileIdx = args.indexOf("--file");
  if (fileIdx !== -1 && args[fileIdx + 1]) {
    const filename = args[fileIdx + 1];
    targets = DECKS.filter((d) => d.html === filename);
    if (targets.length === 0) {
      console.error(`Error: "${filename}" not found in deck registry.`);
      console.error("Use --list to see available decks.");
      process.exit(1);
    }
  }

  // Start local server
  const server = createServer();
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const port = server.address().port;
  const serverUrl = `http://127.0.0.1:${port}`;

  console.log(`\n🔵 Buffalo Projects — Generating ${targets.length} PDF(s)\n`);

  let browser;
  try {
    browser = await chromium.launch();
    let generated = 0;
    for (const deck of targets) {
      const ok = await renderDeck(browser, deck, serverUrl);
      if (ok) generated++;
    }
    console.log(`\n   Done. ${generated} PDF(s) generated in public/slides/\n`);
  } catch (err) {
    console.error("\nError:", err.message);
    if (err.message.includes("Executable doesn't exist")) {
      console.error("\nRun: npx playwright install chromium\n");
    }
    process.exit(1);
  } finally {
    if (browser) await browser.close();
    server.close();
  }
}

main();
