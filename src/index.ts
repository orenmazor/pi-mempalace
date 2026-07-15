import type { ExtensionAPI } from "@earendil-works/pi-coding-agent";
import { resolveStoreDir, loadConfig, ensureStoreDir, type MempalaceConfig } from "./config";
import { MemoryStore } from "./store";
import { schema } from "./schema";

function formatList(memories: { id: string; content: string }[], emptyText: string): string {
  if (memories.length === 0) return emptyText;
  return memories.map((m) => `- [${m.id}] ${m.content}`).join("\n");
}

export default function (pi: ExtensionAPI) {
  const storeDir = resolveStoreDir();
  const config: MempalaceConfig = loadConfig(storeDir);
  let store: MemoryStore;

  // Deferred to session_start per the extensions guide: the factory can run
  // in invocations that never start a session, so filesystem setup happens
  // here, not at module load.
  pi.on("session_start", async (_event, _ctx) => {
    ensureStoreDir(storeDir);
    store = new MemoryStore(storeDir);
  });

  pi.registerTool({
    name: "memory_save",
    label: "Save Memory",
    description: "Save a piece of information to persistent memory, with enough context to be useful later.",
    promptSnippet: "Save important context, decisions, or facts to persistent memory.",
    promptGuidelines: [
      "Use memory_save when the user says 'remember this' or an important decision is made.",
    ],
    parameters: schema({
      type: "object",
      properties: {
        content: { type: "string", description: "The memory content, with enough context to be useful later." },
        project: { type: "string", description: "Project this memory belongs to." },
        topic: { type: "string", description: "Topic tag, e.g. 'architecture', 'preferences'." },
        importance: { type: "number", description: "0.0-1.0, default 0.5." },
      },
      required: ["content"],
    }),
    async execute(_toolCallId: string, params: any) {
      const memory = store.save({
        content: params.content,
        project: params.project ?? config.defaultProject,
        topic: params.topic,
        importance: params.importance,
      });
      return {
        content: [{ type: "text", text: `Saved memory ${memory.id}` }],
        details: memory,
      };
    },
  });

  pi.registerTool({
    name: "memory_search",
    label: "Search Memory",
    description: "Search stored memories using keyword matching.",
    promptSnippet: "Search stored memories by keyword.",
    promptGuidelines: [
      "Use memory_search when the user asks about past decisions or previous conversations.",
    ],
    parameters: schema({
      type: "object",
      properties: {
        query: { type: "string", description: "What to search for." },
        project: { type: "string", description: "Filter to a specific project." },
        topic: { type: "string", description: "Filter to a specific topic." },
        limit: { type: "number", description: "Max results." },
      },
      required: ["query"],
    }),
    async execute(_toolCallId: string, params: any) {
      const results = store.search(params.query, {
        project: params.project,
        topic: params.topic,
        limit: params.limit ?? config.defaultLimit,
      });
      return {
        content: [{ type: "text", text: formatList(results, "No matches.") }],
        details: { results },
      };
    },
  });

  pi.registerTool({
    name: "memory_recall",
    label: "Recall Memory",
    description: "Browse recent memories, optionally filtered by project or topic.",
    promptSnippet: "Browse recent memories by project or topic, without a search query.",
    parameters: schema({
      type: "object",
      properties: {
        project: { type: "string", description: "Filter to a specific project." },
        topic: { type: "string", description: "Filter to a specific topic." },
        limit: { type: "number", description: "Max results." },
      },
    }),
    async execute(_toolCallId: string, params: any) {
      const results = store.recall({
        project: params.project,
        topic: params.topic,
        limit: params.limit ?? config.defaultLimit,
      });
      return {
        content: [{ type: "text", text: formatList(results, "No memories yet.") }],
        details: { results },
      };
    },
  });

  pi.registerTool({
    name: "memory_delete",
    label: "Delete Memory",
    description: "Delete a specific memory by its id. Irreversible.",
    parameters: schema({
      type: "object",
      properties: {
        id: { type: "string", description: "The memory id to delete." },
      },
      required: ["id"],
    }),
    async execute(_toolCallId: string, params: any) {
      const deleted = store.delete(params.id);
      return {
        content: [
          {
            type: "text",
            text: deleted ? `Deleted ${params.id}` : `No memory found with id ${params.id}`,
          },
        ],
        details: { deleted },
      };
    },
  });

  pi.registerTool({
    name: "memory_status",
    label: "Memory Status",
    description: "Show memory store status: count, size, location, and active config.",
    parameters: schema({ type: "object", properties: {} }),
    async execute() {
      const status = store.status();
      return {
        content: [
          {
            type: "text",
            text: [
              `Total memories: ${status.count}`,
              `Storage: ${status.path} (${status.sizeBytes} bytes)`,
              `Default project: ${config.defaultProject ?? "(none)"}`,
              `Default result limit: ${config.defaultLimit}`,
            ].join("\n"),
          },
        ],
        details: { ...status, config },
      };
    },
  });
}
