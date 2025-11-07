#!/usr/bin/env node
/**
 * Design System Visual Audit
 * Captures screenshots of all major pages for design system documentation
 */

import { chromium } from "playwright";
import { mkdir } from "fs/promises";
import { join } from "path";

const BASE_URL = "http://localhost:3000";
const OUTPUT_DIR = ".playwright-mcp/design-system-audit";

const pages = [
  { name: "01-homepage", url: "/", viewport: { width: 1440, height: 900 } },
  {
    name: "02-homepage-mobile",
    url: "/",
    viewport: { width: 375, height: 812 },
  },
  {
    name: "03-projects",
    url: "/projects",
    viewport: { width: 1440, height: 900 },
  },
  {
    name: "04-projects-mobile",
    url: "/projects",
    viewport: { width: 375, height: 812 },
  },
  {
    name: "05-resources",
    url: "/resources",
    viewport: { width: 1440, height: 900 },
  },
  { name: "06-about", url: "/about", viewport: { width: 1440, height: 900 } },
  { name: "07-signin", url: "/signin", viewport: { width: 1440, height: 900 } },
  {
    name: "08-local-workspace",
    url: "/local",
    viewport: { width: 1440, height: 900 },
  },
];

async function captureDesignSystemAudit() {
  console.log("🎨 Design System Visual Audit Starting...\n");

  // Ensure output directory exists
  await mkdir(OUTPUT_DIR, { recursive: true });

  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext();

  for (const page of pages) {
    console.log(`📸 Capturing: ${page.name}`);
    console.log(`   URL: ${page.url}`);
    console.log(`   Viewport: ${page.viewport.width}x${page.viewport.height}`);

    const browserPage = await context.newPage();
    await browserPage.setViewportSize(page.viewport);

    try {
      await browserPage.goto(`${BASE_URL}${page.url}`, {
        waitUntil: "networkidle",
        timeout: 30000,
      });

      // Wait for animations to settle
      await browserPage.waitForTimeout(1000);

      const screenshotPath = join(OUTPUT_DIR, `${page.name}.png`);
      await browserPage.screenshot({
        path: screenshotPath,
        fullPage: true,
      });

      console.log(`   ✅ Saved to: ${screenshotPath}\n`);
    } catch (error) {
      console.log(`   ❌ Error: ${error.message}\n`);
    } finally {
      await browserPage.close();
    }
  }

  await browser.close();

  console.log("✨ Design System Visual Audit Complete!");
  console.log(`📁 Screenshots saved to: ${OUTPUT_DIR}\n`);
}

captureDesignSystemAudit().catch(console.error);
