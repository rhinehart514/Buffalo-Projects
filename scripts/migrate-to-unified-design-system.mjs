#!/usr/bin/env node

/**
 * Migration Script: Update all components to use unified design system
 *
 * This script systematically replaces old component imports with new unified components
 * from `/src/components/ui-next/`
 *
 * Usage: node scripts/migrate-to-unified-design-system.mjs
 */

import { readFileSync, writeFileSync } from "fs";
import { glob } from "glob";
import { join, dirname } from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const rootDir = join(__dirname, "..");

// Component migration mappings
const migrations = {
  // Import statement replacements
  imports: [
    {
      from: 'import { Button } from "@/components/ui/button"',
      to: 'import { Button } from "@/components/ui-next"',
    },
    {
      from: 'import { Card } from "@/components/ui/card"',
      to: 'import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from "@/components/ui-next"',
    },
    {
      from: 'import { Input } from "@/components/ui/input"',
      to: 'import { Input, Textarea } from "@/components/ui-next"',
    },
    {
      from: 'import { Badge } from "@/components/ui/badge"',
      to: 'import { Badge, Dot } from "@/components/ui-next"',
    },
  ],

  // Button API changes
  buttonChanges: [
    // Remove asChild and wrap with Link
    {
      pattern:
        /<Button\s+asChild([^>]*)>\s*<Link\s+href="([^"]+)">([^<]+)<\/Link>\s*<\/Button>/g,
      replacement: '<Link href="$2"><Button$1>$3</Button></Link>',
    },
  ],
};

// Files to process
const patterns = [
  "app/**/*.{ts,tsx}",
  "src/components/**/*.{ts,tsx}",
  "!src/components/ui-next/**", // Skip the new components
  "!src/components/yc/**", // Skip YC components
  "!src/components/openai/**", // Skip OpenAI components
  "!**/*.test.{ts,tsx}", // Skip tests for now
  "!**/node_modules/**",
];

async function migrateFile(filePath) {
  try {
    let content = readFileSync(filePath, "utf-8");
    let modified = false;

    // Apply import replacements
    for (const migration of migrations.imports) {
      if (content.includes(migration.from)) {
        content = content.replace(migration.from, migration.to);
        modified = true;
      }
    }

    // Apply Button API changes
    for (const change of migrations.buttonChanges) {
      if (change.pattern.test(content)) {
        content = content.replace(change.pattern, change.replacement);
        modified = true;
      }
    }

    if (modified) {
      writeFileSync(filePath, content, "utf-8");
      console.log(`✓ Migrated: ${filePath}`);
      return true;
    }

    return false;
  } catch (error) {
    console.error(`✗ Error migrating ${filePath}:`, error.message);
    return false;
  }
}

async function main() {
  console.log("🚀 Starting unified design system migration...\n");

  const files = await glob(patterns, {
    cwd: rootDir,
    absolute: true,
  });

  console.log(`Found ${files.length} files to check\n`);

  let migratedCount = 0;
  let skippedCount = 0;

  for (const file of files) {
    const wasMigrated = await migrateFile(file);
    if (wasMigrated) {
      migratedCount++;
    } else {
      skippedCount++;
    }
  }

  console.log("\n📊 Migration Summary:");
  console.log(`✓ Migrated: ${migratedCount} files`);
  console.log(`○ Skipped: ${skippedCount} files (no changes needed)`);
  console.log(`📁 Total: ${files.length} files checked`);

  if (migratedCount > 0) {
    console.log("\n✨ Migration complete! Next steps:");
    console.log("1. Run `npm run typecheck` to verify types");
    console.log("2. Run `npm run lint` to check for issues");
    console.log("3. Test the app thoroughly");
    console.log("4. Commit the changes");
  } else {
    console.log("\n✓ No migrations needed - all files are up to date!");
  }
}

main().catch(console.error);
