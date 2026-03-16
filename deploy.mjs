#!/usr/bin/env node
/* global console, process */

/**
 * Buffalo Projects - Deployment Script (cross-platform)
 * Replaces deploy.sh for Windows/macOS/Linux compatibility.
 */

import { execSync } from "node:child_process";
import { existsSync } from "node:fs";

function run(cmd) {
  try {
    execSync(cmd, { stdio: "inherit" });
    return true;
  } catch {
    return false;
  }
}

function commandExists(cmd) {
  try {
    execSync(
      process.platform === "win32" ? `where ${cmd}` : `command -v ${cmd}`,
      { stdio: "ignore" },
    );
    return true;
  } catch {
    return false;
  }
}

console.log("Buffalo Projects - Production Deployment");
console.log("==========================================\n");

if (!commandExists("node")) {
  console.error("Node.js is required. Install from https://nodejs.org");
  process.exit(1);
}

if (!existsSync("node_modules")) {
  console.log("Installing dependencies...");
  run("npm install");
}

console.log("Building for production...");
if (!run("npm run build")) {
  console.error("Build failed. Fix errors and try again.");
  process.exit(1);
}

console.log("\nBuild successful!\n");

if (!commandExists("vercel")) {
  console.log("Installing Vercel CLI...");
  run("npm i -g vercel");
}

console.log("Deploying to Vercel...\n");

if (run("vercel --prod")) {
  console.log("\n==========================================");
  console.log("DEPLOYMENT SUCCESSFUL!");
  console.log("==========================================\n");
  console.log("Next steps:");
  console.log("1. Add custom domain in Vercel dashboard");
  console.log("2. Configure environment variables in Vercel project settings");
  console.log("");
} else {
  console.error("Deployment failed. Check the errors above.");
  process.exit(1);
}
