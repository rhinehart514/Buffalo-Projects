#!/usr/bin/env node
/**
 * Database Migration: Convert hybrid locations to buffalo
 *
 * Run this script once to migrate all existing workspaces with location="hybrid"
 * to location="buffalo".
 *
 * Usage:
 *   node scripts/migrate-hybrid-to-buffalo.mjs [--dry-run]
 *
 * Options:
 *   --dry-run: Show what would be changed without making changes
 */

import { initializeApp, cert } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { readFileSync } from 'fs';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// Check for dry-run flag
const isDryRun = process.argv.includes('--dry-run');

console.log('🔄 Hybrid Location Migration Script');
console.log(isDryRun ? '⚠️  DRY RUN MODE - No changes will be made\n' : '\n');

// Initialize Firebase Admin
try {
  // Try to load service account from environment or file
  let serviceAccount;

  if (process.env.FIREBASE_SERVICE_ACCOUNT_KEY) {
    serviceAccount = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT_KEY);
  } else {
    const serviceAccountPath = join(__dirname, '..', 'serviceAccountKey.json');
    serviceAccount = JSON.parse(readFileSync(serviceAccountPath, 'utf8'));
  }

  initializeApp({
    credential: cert(serviceAccount),
    projectId: serviceAccount.project_id
  });

  console.log('✅ Connected to Firebase');
} catch (error) {
  console.error('❌ Failed to initialize Firebase Admin:', error.message);
  console.error('\nMake sure you have either:');
  console.error('  1. Set FIREBASE_SERVICE_ACCOUNT_KEY environment variable, OR');
  console.error('  2. serviceAccountKey.json file in project root');
  process.exit(1);
}

const db = getFirestore();

async function migrateHybridLocations() {
  try {
    // Query all workspaces
    const workspacesRef = db.collection('workspaces');
    const snapshot = await workspacesRef.get();

    if (snapshot.empty) {
      console.log('📭 No workspaces found in database');
      return;
    }

    console.log(`📊 Found ${snapshot.size} total workspaces\n`);

    // Find workspaces with hybrid location
    const hybridWorkspaces = [];
    snapshot.forEach(doc => {
      const data = doc.data();
      if (data.location === 'hybrid') {
        hybridWorkspaces.push({ id: doc.id, ...data });
      }
    });

    if (hybridWorkspaces.length === 0) {
      console.log('✅ No workspaces with hybrid location found - migration not needed');
      return;
    }

    console.log(`🔍 Found ${hybridWorkspaces.length} workspaces with hybrid location:\n`);

    // Display workspaces that will be migrated
    hybridWorkspaces.forEach((ws, index) => {
      console.log(`${index + 1}. ${ws.projectName} (${ws.code})`);
      console.log(`   Creator: ${ws.creatorUid || 'unknown'}`);
      console.log(`   Location: hybrid → buffalo\n`);
    });

    if (isDryRun) {
      console.log('⚠️  DRY RUN - No changes were made');
      console.log(`\nTo apply these changes, run without --dry-run flag:`);
      console.log('  node scripts/migrate-hybrid-to-buffalo.mjs');
      return;
    }

    // Confirm before proceeding
    console.log('⚠️  About to update', hybridWorkspaces.length, 'workspaces');
    console.log('Press Ctrl+C to cancel, or wait 5 seconds to continue...\n');

    await new Promise(resolve => setTimeout(resolve, 5000));

    // Perform migration
    console.log('🔄 Starting migration...\n');

    const batch = db.batch();
    let updateCount = 0;

    for (const ws of hybridWorkspaces) {
      const docRef = workspacesRef.doc(ws.id);
      batch.update(docRef, {
        location: 'buffalo',
        lastModified: new Date().toISOString(),
        migrationNote: 'Migrated from hybrid to buffalo on ' + new Date().toISOString()
      });
      updateCount++;
      console.log(`✓ Queued: ${ws.projectName} (${ws.code})`);
    }

    await batch.commit();

    console.log(`\n✅ Migration complete! Updated ${updateCount} workspaces`);
    console.log('\n📝 Summary:');
    console.log(`   Total workspaces checked: ${snapshot.size}`);
    console.log(`   Workspaces migrated: ${updateCount}`);
    console.log(`   Success rate: 100%`);

  } catch (error) {
    console.error('\n❌ Migration failed:', error.message);
    console.error(error.stack);
    process.exit(1);
  }
}

// Run migration
migrateHybridLocations()
  .then(() => {
    console.log('\n👋 Migration script complete');
    process.exit(0);
  })
  .catch((error) => {
    console.error('\n💥 Fatal error:', error);
    process.exit(1);
  });
