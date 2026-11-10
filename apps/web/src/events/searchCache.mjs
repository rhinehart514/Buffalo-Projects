import { mkdir, readFile, writeFile, rename } from "node:fs/promises";
import { join } from "node:path";
import { createHash } from "node:crypto";

export class SourceCache {
  constructor(
    directory,
    { ttl = 300000, maxAge = 86400000, now = Date.now } = {},
  ) {
    this.directory = directory;
    this.ttl = ttl;
    this.maxAge = maxAge;
    this.now = now;
    this.memory = new Map();
    this.pending = new Map();
  }
  async get(key, load) {
    if (this.pending.has(key)) return this.pending.get(key);
    const work = this.read(key, load).finally(() => this.pending.delete(key));
    this.pending.set(key, work);
    return work;
  }
  async read(key, load) {
    const file =
      this.directory &&
      join(
        this.directory,
        createHash("sha256").update(key).digest("hex") + ".json",
      );
    let cached = this.memory.get(key);
    if (!cached && file) {
      try {
        const value = JSON.parse(await readFile(file, "utf8"));
        if (Array.isArray(value.rows) && Number.isFinite(value.at))
          // `meta` is optional summary data a reader returned beside its rows.
          cached = value;
      } catch {
        /* A missing or corrupt public cache triggers a fresh read. */
      }
    }
    const age = cached ? this.now() - cached.at : Infinity;
    if (age >= 0 && age < this.ttl) return { ...cached, stale: false };
    try {
      const loaded = await load();
      const rows = Array.isArray(loaded) ? loaded : loaded?.rows;
      if (!Array.isArray(rows)) throw new Error("Invalid source inventory");
      const value = { at: this.now(), rows, stale: false };
      if (!Array.isArray(loaded) && loaded.meta) value.meta = loaded.meta;
      if (file) {
        await mkdir(this.directory, { recursive: true, mode: 0o700 });
        await writeFile(file + ".tmp", JSON.stringify(value), { mode: 0o600 });
        await rename(file + ".tmp", file);
      }
      if (this.memory.size >= 30)
        this.memory.delete(this.memory.keys().next().value);
      this.memory.set(key, value);
      return value;
    } catch (error) {
      if (age >= 0 && age <= this.maxAge) return { ...cached, stale: true };
      throw error;
    }
  }
}
