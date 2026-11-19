import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { DatabaseSync } from "node:sqlite";

import { recipeStorageId, type IntegrationRecipe } from "./recipes";

export class DiscoveryStore {
  readonly db: DatabaseSync;
  constructor(path: string) {
    if (path !== ":memory:") {
      mkdirSync(dirname(path), { recursive: true });
    }
    this.db = new DatabaseSync(path);
    this.db.exec(`PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000;
      CREATE TABLE IF NOT EXISTS sources (
        url TEXT PRIMARY KEY, region TEXT NOT NULL, parent TEXT, reason TEXT NOT NULL,
        depth INTEGER NOT NULL, mechanism TEXT, status TEXT NOT NULL DEFAULT 'pending',
        next_due INTEGER NOT NULL DEFAULT 0, attempts INTEGER NOT NULL DEFAULT 0,
        failures INTEGER NOT NULL DEFAULT 0, observations INTEGER NOT NULL DEFAULT 0,
        gain INTEGER NOT NULL DEFAULT 0, cost_ms INTEGER NOT NULL DEFAULT 0,
        etag TEXT, modified TEXT, last_error TEXT, created_at TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS runs(id TEXT PRIMARY KEY, started_at TEXT NOT NULL, ended_at TEXT, summary TEXT);
      CREATE TABLE IF NOT EXISTS observations(id TEXT PRIMARY KEY, run_id TEXT NOT NULL, source_url TEXT NOT NULL,
        observed_at TEXT NOT NULL,status TEXT NOT NULL,http_status INTEGER,content_hash TEXT,blob_path TEXT,
        mechanism TEXT,complete INTEGER NOT NULL,bytes INTEGER NOT NULL,duration_ms INTEGER NOT NULL,requests INTEGER NOT NULL,reason TEXT);
      CREATE TABLE IF NOT EXISTS observation_context(observation_id TEXT PRIMARY KEY,response_url TEXT NOT NULL,content_type TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS records(id TEXT PRIMARY KEY,region TEXT NOT NULL,source_url TEXT NOT NULL,
        canonical_url TEXT NOT NULL,type TEXT NOT NULL,title TEXT NOT NULL,hash TEXT NOT NULL,data TEXT NOT NULL,
        locality TEXT NOT NULL,first_seen TEXT NOT NULL,last_seen TEXT NOT NULL,baseline_match INTEGER NOT NULL);
      CREATE TABLE IF NOT EXISTS versions(record_id TEXT NOT NULL,observation_id TEXT NOT NULL,hash TEXT NOT NULL,
        data TEXT NOT NULL,change_kind TEXT NOT NULL,PRIMARY KEY(record_id,observation_id));
      CREATE TABLE IF NOT EXISTS entities(id TEXT PRIMARY KEY,name TEXT,url TEXT,identifier TEXT,basis TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS edges(subject TEXT NOT NULL,predicate TEXT NOT NULL,object TEXT NOT NULL,
        status TEXT NOT NULL,evidence_path TEXT NOT NULL,observation_id TEXT NOT NULL,
        PRIMARY KEY(subject,predicate,object,evidence_path,observation_id));
      CREATE TABLE IF NOT EXISTS tasks(id TEXT PRIMARY KEY,source_url TEXT NOT NULL,role TEXT NOT NULL,
        status TEXT NOT NULL DEFAULT 'pending',reason TEXT NOT NULL,evidence TEXT NOT NULL,
        created_at TEXT NOT NULL,result TEXT);
      CREATE TABLE IF NOT EXISTS recipes(id TEXT PRIMARY KEY,source_url TEXT NOT NULL,version INTEGER NOT NULL,
        definition TEXT NOT NULL,observation_id TEXT NOT NULL,verified_runs INTEGER NOT NULL DEFAULT 0);
      CREATE TABLE IF NOT EXISTS metadata(key TEXT PRIMARY KEY,value TEXT NOT NULL);
      CREATE TABLE IF NOT EXISTS record_resolutions(record_id TEXT PRIMARY KEY,decision TEXT NOT NULL,
        same_as TEXT,reason TEXT NOT NULL,decided_at TEXT NOT NULL);
      CREATE INDEX IF NOT EXISTS source_frontier ON sources(region,status,attempts);
      CREATE INDEX IF NOT EXISTS source_due ON sources(region,next_due);
      CREATE INDEX IF NOT EXISTS record_url ON records(canonical_url);
      CREATE INDEX IF NOT EXISTS observation_run ON observations(run_id);
    `);
  }
  cycleLease() {
    return this.db
      .prepare("SELECT value FROM metadata WHERE key='cycle-lease'")
      .get();
  }
  setCycleLease(runId: string, until: number) {
    this.db
      .prepare(
        "INSERT OR REPLACE INTO metadata (key,value) VALUES('cycle-lease',?)",
      )
      .run(JSON.stringify({ runId, until }));
  }
  releaseCycleLease(runId: string) {
    this.db
      .prepare(
        "DELETE FROM metadata WHERE key='cycle-lease' AND json_extract(value,'$.runId')=?",
      )
      .run(runId);
  }
  pendingTask(id: string) {
    return this.db
      .prepare("SELECT * FROM tasks WHERE id=? AND status='pending'")
      .get(id);
  }
  taskEvidence(id: string, sourceUrl: string) {
    return this.db
      .prepare("SELECT * FROM observations WHERE id=? AND source_url=?")
      .get(id, sourceUrl);
  }
  resolveTask(id: string, result: string) {
    this.db
      .prepare("UPDATE tasks SET status='resolved',result=? WHERE id=?")
      .run(result, id);
  }
  sourceDepth(url: string): number {
    return Number(
      this.db.prepare("SELECT depth FROM sources WHERE url=?").get(url)?.[
        "depth"
      ] ?? 0,
    );
  }
  scheduleSourceReview(url: string, nextDue: number, reason: string) {
    this.db
      .prepare("UPDATE sources SET next_due=?,last_error=? WHERE url=?")
      .run(nextDue, reason, url);
  }
  registerRecipe(recipe: IntegrationRecipe, observationId: string) {
    this.db
      .prepare(
        "INSERT INTO recipes (id,source_url,version,definition,observation_id,verified_runs) VALUES(?,?,?,?,?,0)",
      )
      .run(
        recipeStorageId(recipe),
        recipe.sourceUrl,
        recipe.version,
        JSON.stringify(recipe),
        observationId,
      );
    this.db
      .prepare("UPDATE sources SET next_due=0 WHERE url=?")
      .run(recipe.sourceUrl);
  }
  retainedRecipe(id: string, version: number, sourceUrl: string) {
    return this.db
      .prepare(
        "SELECT definition FROM recipes WHERE id=? AND version=? AND source_url=?",
      )
      .get(recipeStorageId({ id, version, sourceUrl }), version, sourceUrl);
  }
  transaction<T>(fn: () => T): T {
    this.db.exec("BEGIN IMMEDIATE");
    try {
      const result = fn();
      this.db.exec("COMMIT");
      return result;
    } catch (error) {
      this.db.exec("ROLLBACK");
      throw error;
    }
  }
  close() {
    this.db.close();
  }
}
