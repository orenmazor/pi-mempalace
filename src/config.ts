import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";

/**
 * All configuration is resolved once, at session start, in this order:
 *   1. MEMPALACE_DIR env var (storage location only)
 *   2. ~/.mempalace/config.json (everything else)
 *   3. built-in defaults
 *
 * Convention over ceremony: one directory, one config file, one obvious
 * default location that isn't buried inside any single tool's private
 * config folder.
 */
export interface MempalaceConfig {
  /** Project name to use when a tool call doesn't specify one. */
  defaultProject: string | null;
  /** Max results returned by search/recall when the caller doesn't specify a limit. */
  defaultLimit: number;
}

const DEFAULT_CONFIG: MempalaceConfig = {
  defaultProject: null,
  defaultLimit: 5,
};

export function resolveStoreDir(): string {
  return process.env.MEMPALACE_DIR ?? path.join(os.homedir(), ".mempalace");
}

export function loadConfig(storeDir: string): MempalaceConfig {
  const configPath = path.join(storeDir, "config.json");
  if (!fs.existsSync(configPath)) {
    return { ...DEFAULT_CONFIG };
  }
  try {
    const raw = JSON.parse(fs.readFileSync(configPath, "utf8"));
    return { ...DEFAULT_CONFIG, ...raw };
  } catch {
    // A malformed config file falls back to defaults rather than crashing
    // the whole extension — memory is a nice-to-have, not load-bearing.
    return { ...DEFAULT_CONFIG };
  }
}

export function ensureStoreDir(storeDir: string): void {
  fs.mkdirSync(storeDir, { recursive: true });
}
