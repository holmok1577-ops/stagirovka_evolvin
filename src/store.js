import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";

export class ReviewStore {
  constructor(filePath) {
    this.filePath = resolve(filePath);
    this.writeQueue = Promise.resolve();
  }

  async init() {
    await mkdir(dirname(this.filePath), { recursive: true });
    try {
      await readFile(this.filePath, "utf8");
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
      await writeFile(this.filePath, "[]\n", "utf8");
    }
  }

  async all() {
    const raw = await readFile(this.filePath, "utf8");
    const records = JSON.parse(raw);
    return records.sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
  }

  async insert(record) {
    return this.#mutate((records) => [record, ...records]);
  }

  async update(id, patch) {
    let updated = null;
    await this.#mutate((records) => records.map((record) => {
      if (record.id !== id) return record;
      updated = { ...record, ...patch, updatedAt: new Date().toISOString() };
      return updated;
    }));
    return updated;
  }

  async #mutate(transform) {
    const operation = this.writeQueue.then(async () => {
      const current = await this.all();
      const next = transform(current);
      const tempPath = `${this.filePath}.tmp`;
      await writeFile(tempPath, `${JSON.stringify(next, null, 2)}\n`, "utf8");
      await rename(tempPath, this.filePath);
      return next;
    });

    this.writeQueue = operation.catch(() => {});
    return operation;
  }
}
