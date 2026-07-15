import * as fs from "node:fs";
import * as path from "node:path";
import * as crypto from "node:crypto";

/**
 * Storage: a single append-only JSONL file. One memory per line.
 *
 * Deliberately not SQLite, not a vector index, not an embedding model.
 * Those buy semantic search at the cost of native deps, a model download,
 * and a much bigger surface to reason about. Keyword scoring over a flat
 * file covers the actual use case (recall specific facts and decisions)
 * without any of that — and the file is human-readable and grep-able,
 * which a binary database is not.
 */
export interface Memory {
  id: string;
  content: string;
  project: string | null;
  topic: string | null;
  importance: number;
  createdAt: string;
}

export interface SaveInput {
  content: string;
  project?: string | null;
  topic?: string | null;
  importance?: number;
}

export interface QueryOptions {
  project?: string | null;
  topic?: string | null;
  limit?: number;
}

export class MemoryStore {
  private readonly filePath: string;

  constructor(storeDir: string) {
    this.filePath = path.join(storeDir, "memories.jsonl");
  }

  private readAll(): Memory[] {
    if (!fs.existsSync(this.filePath)) return [];
    return fs
      .readFileSync(this.filePath, "utf8")
      .split("\n")
      .filter((line) => line.trim().length > 0)
      .map((line) => JSON.parse(line) as Memory);
  }

  save(input: SaveInput): Memory {
    const memory: Memory = {
      id: crypto.randomUUID(),
      content: input.content,
      project: input.project ?? null,
      topic: input.topic ?? null,
      importance: input.importance ?? 0.5,
      createdAt: new Date().toISOString(),
    };
    fs.appendFileSync(this.filePath, JSON.stringify(memory) + "\n");
    return memory;
  }

  search(query: string, opts: QueryOptions = {}): Memory[] {
    const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
    const limit = opts.limit ?? 5;
    return this.readAll()
      .filter((m) => (opts.project ? m.project === opts.project : true))
      .filter((m) => (opts.topic ? m.topic === opts.topic : true))
      .map((memory) => {
        const haystack = memory.content.toLowerCase();
        const score = terms.reduce((acc, t) => acc + (haystack.includes(t) ? 1 : 0), 0);
        return { memory, score };
      })
      .filter((r) => r.score > 0)
      .sort((a, b) => b.score - a.score || (a.memory.createdAt < b.memory.createdAt ? 1 : -1))
      .slice(0, limit)
      .map((r) => r.memory);
  }

  recall(opts: QueryOptions = {}): Memory[] {
    const limit = opts.limit ?? 10;
    return this.readAll()
      .filter((m) => (opts.project ? m.project === opts.project : true))
      .filter((m) => (opts.topic ? m.topic === opts.topic : true))
      .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))
      .slice(0, limit);
  }

  delete(id: string): boolean {
    const all = this.readAll();
    const next = all.filter((m) => m.id !== id);
    if (next.length === all.length) return false;
    const body = next.map((m) => JSON.stringify(m)).join("\n");
    fs.writeFileSync(this.filePath, body.length ? body + "\n" : "");
    return true;
  }

  status(): { count: number; sizeBytes: number; path: string } {
    const all = this.readAll();
    const sizeBytes = fs.existsSync(this.filePath) ? fs.statSync(this.filePath).size : 0;
    return { count: all.length, sizeBytes, path: this.filePath };
  }
}
