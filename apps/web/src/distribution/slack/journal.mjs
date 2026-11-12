import { mkdir, readFile, writeFile, rename } from "node:fs/promises";
import { join } from "node:path";

/**
 * The durable request journal (`requests.json`). Every admitted Slack event is
 * claimed here before it is acknowledged, so a redelivered event is never
 * answered twice. Rows hold structured criteria only, never message text.
 */
export class RequestJournal {
  constructor(directory) {
    this.directory = directory;
    this.records = new Map();
    this.saves = Promise.resolve();
    /** Set when a write failed: the runtime then refuses new work rather than risk duplicates. */
    this.broken = false;
  }

  /** Loads the journal and repairs searches a restart interrupted. */
  async init(repair) {
    await mkdir(this.directory, { recursive: true, mode: 0o700 });
    try {
      const rows = JSON.parse(
        await readFile(join(this.directory, "requests.json"), "utf8"),
      );
      for (const row of rows) this.records.set(row.id, row);
    } catch (error) {
      if (error.code !== "ENOENT")
        throw new Error(
          "Request journal unreadable; refusing possible duplicate sends",
        );
    }
    for (const row of this.records.values())
      if (row.status === "searching" && row.ts) row.status = await repair(row);
    await this.save();
  }

  has(id) {
    return this.records.has(id);
  }

  get(id) {
    return this.records.get(id);
  }

  rows() {
    return this.records.values();
  }

  /** Adds a claimed row and persists it before the caller acknowledges Slack. */
  async claim(row) {
    if (this.broken) throw new Error("Request state unavailable");
    this.records.set(row.id, row);
    await this.save();
    return row;
  }

  save() {
    const save = this.saves.then(async () => {
      const rows = [...this.records.values()].slice(-2000);
      await writeFile(
        join(this.directory, "requests.json.tmp"),
        JSON.stringify(rows),
        { mode: 0o600 },
      );
      await rename(
        join(this.directory, "requests.json.tmp"),
        join(this.directory, "requests.json"),
      );
    });
    this.saves = save.catch(() => {
      this.broken = true;
    });
    return save;
  }
}
