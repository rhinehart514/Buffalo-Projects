#!/usr/bin/env node
/**
 * Verify Playwright MCP Setup for Claude Desktop
 * Checks configuration files and MCP server availability
 */

import { readFileSync, existsSync } from "node:fs";
import { homedir } from "node:os";
import { resolve } from "node:path";
import { spawn } from "node:child_process";

const platform = process.platform;
const homeDir = homedir();

// Platform-specific config paths
const configPaths = {
  darwin: `${homeDir}/Library/Application Support/Claude/claude_desktop_config.json`,
  linux: `${homeDir}/.config/claude/claude_desktop_config.json`,
  win32: `${process.env.APPDATA}\\Claude\\claude_desktop_config.json`,
};

const homeConfigPath = `${homeDir}/@config.toml`;

console.log("🔍 Verifying Playwright MCP Setup for Claude Desktop\n");

// Check Claude Desktop config
const claudeConfigPath = configPaths[platform];
console.log(`📁 Checking Claude Desktop config: ${claudeConfigPath}`);

if (existsSync(claudeConfigPath)) {
  try {
    const config = JSON.parse(readFileSync(claudeConfigPath, "utf8"));
    const playwrightConfig = config.mcpServers?.playwright;

    if (playwrightConfig) {
      console.log("✅ Playwright MCP found in Claude Desktop config");
      console.log(`   Command: ${playwrightConfig.command}`);
      console.log(`   Args: ${playwrightConfig.args?.join(" ") || "none"}`);
      console.log(`   Env: ${JSON.stringify(playwrightConfig.env || {})}`);

      // Check for -y flag
      if (playwrightConfig.args?.includes("-y")) {
        console.log("✅ Auto-install flag (-y) is present");
      } else {
        console.log("⚠️  Consider adding -y flag for auto-install");
      }

      // Check for PWD env
      if (playwrightConfig.env?.PWD) {
        console.log(`✅ Working directory set: ${playwrightConfig.env.PWD}`);
      } else {
        console.log("⚠️  Consider setting PWD environment variable");
      }
    } else {
      console.log("❌ Playwright MCP not found in Claude Desktop config");
    }
  } catch (error) {
    console.log(`❌ Error reading config: ${error.message}`);
  }
} else {
  console.log(`⚠️  Claude Desktop config not found at ${claudeConfigPath}`);
  console.log("   Claude Desktop may not be installed or configured");
}

// Check home directory @config.toml
console.log(`\n📁 Checking home directory @config.toml: ${homeConfigPath}`);
if (existsSync(homeConfigPath)) {
  console.log("✅ @config.toml found in home directory");
  try {
    const content = readFileSync(homeConfigPath, "utf8");
    if (content.includes("playwright")) {
      console.log("✅ Playwright configuration found in @config.toml");
    }
  } catch (error) {
    console.log(`⚠️  Error reading @config.toml: ${error.message}`);
  }
} else {
  console.log("ℹ️  @config.toml not found in home directory (optional)");
}

// Test MCP server availability
console.log("\n🧪 Testing MCP server availability...");
const testMCP = spawn("npx", ["-y", "@playwright/mcp@latest", "--version"], {
  stdio: "pipe",
  shell: true,
});

let output = "";
testMCP.stdout.on("data", (data) => {
  output += data.toString();
});

testMCP.stderr.on("data", (data) => {
  output += data.toString();
});

testMCP.on("close", (code) => {
  if (
    code === 0 ||
    output.includes("Playwright") ||
    output.includes("version")
  ) {
    console.log("✅ Playwright MCP package is accessible");
  } else {
    console.log("⚠️  Could not verify Playwright MCP package");
    console.log(`   Exit code: ${code}`);
  }

  // Check Node.js
  console.log("\n📦 Environment checks:");
  const nodeVersion = process.version;
  console.log(
    `   Node.js: ${nodeVersion} ${parseInt(nodeVersion.slice(1)) >= 18 ? "✅" : "❌ (need 18+)"}`,
  );

  // Check Playwright
  const playwrightTest = spawn("npx", ["playwright", "--version"], {
    stdio: "pipe",
    shell: true,
  });

  playwrightTest.on("close", (pwCode) => {
    if (pwCode === 0) {
      console.log("   Playwright: ✅ Installed");
    } else {
      console.log(
        "   Playwright: ⚠️  Not found (install with: npm install -D @playwright/test)",
      );
    }

    console.log("\n✨ Setup verification complete!");
    console.log("\n📝 Next steps:");
    console.log("   1. Restart Claude Desktop to load new MCP configuration");
    console.log("   2. Check Claude Desktop for MCP server status");
    console.log('   3. Test with: "What Playwright projects are configured?"');
  });
});
