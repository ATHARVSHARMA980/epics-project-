import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { getAgroMcpUrl } from "./env";

export interface McpToolSchema {
  name: string;
  description?: string;
  inputSchema: Record<string, unknown>;
}

export interface AgroToolResponse<T = unknown> {
  ok: boolean;
  serverUnavailable: boolean;
  cached: boolean;
  data: T | null;
  error?: string;
}

interface CacheEntry {
  data: unknown;
  error?: string;
  expiresAt: number;
}

const CACHE_TTL_MS = 30 * 60 * 1000; // 30 minutes
const CONNECT_TIMEOUT_MS = 15000;

// Module-scoped caches (also attached to globalThis so Next.js dev HMR keeps them)
const globalCache = globalThis as unknown as {
  __agroToolsCache?: McpToolSchema[] | null;
  __agroResultsCache?: Map<string, CacheEntry>;
};

let cachedTools: McpToolSchema[] | null = globalCache.__agroToolsCache ?? null;
const resultCache: Map<string, CacheEntry> =
  globalCache.__agroResultsCache ?? new Map<string, CacheEntry>();
globalCache.__agroResultsCache = resultCache;

function roundCoord(value: number): string {
  return value.toFixed(2);
}

function makeCacheKey(name: string, args: Record<string, unknown>): string {
  const normalized: Record<string, unknown> = { ...args };
  if (typeof normalized.latitude === "number") {
    normalized.latitude = roundCoord(normalized.latitude);
  }
  if (typeof normalized.longitude === "number") {
    normalized.longitude = roundCoord(normalized.longitude);
  }
  return `${name}:${JSON.stringify(normalized, Object.keys(normalized).sort())}`;
}

async function withMcpClient<T>(
  fn: (client: Client) => Promise<T>
): Promise<T> {
  const url = new URL(getAgroMcpUrl());
  const transport = new StreamableHTTPClientTransport(url, {
    reconnectionOptions: {
      maxRetries: 0,
      initialReconnectionDelay: 500,
      maxReconnectionDelay: 1000,
      reconnectionDelayGrowFactor: 1,
    },
  });

  const client = new Client({
    name: "kisansaathi-web",
    version: "0.1.0",
  });

  const timeoutPromise = new Promise<never>((_, reject) => {
    setTimeout(
      () => reject(new Error("AgroLLaMA MCP request timed out")),
      CONNECT_TIMEOUT_MS
    );
  });

  try {
    await Promise.race([client.connect(transport), timeoutPromise]);
    return await Promise.race([fn(client), timeoutPromise]);
  } finally {
    try {
      await transport.close();
    } catch {
      // Ignore close errors if connection never established
    }
  }
}

function parseToolPayload(raw: unknown): { data: unknown; toolError?: string } {
  if (!raw || typeof raw !== "object") {
    return { data: raw };
  }

  const record = raw as {
    structuredContent?: unknown;
    content?: Array<{ type?: string; text?: string }>;
    isError?: boolean;
  };

  let parsed: unknown = record.structuredContent;

  if (parsed === undefined && Array.isArray(record.content)) {
    const text = record.content
      .filter((item) => item.type === "text" && typeof item.text === "string")
      .map((item) => item.text as string)
      .join("\n")
      .trim();

    if (text) {
      try {
        parsed = JSON.parse(text);
      } catch {
        parsed = { text };
      }
    }
  }

  if (parsed && typeof parsed === "object" && "error" in parsed) {
    const errVal = (parsed as { error?: unknown }).error;
    if (errVal) {
      return { data: parsed, toolError: String(errVal) };
    }
  }

  if (record.isError) {
    return {
      data: parsed ?? null,
      toolError:
        typeof parsed === "string"
          ? parsed
          : JSON.stringify(parsed ?? "Tool returned an error"),
    };
  }

  return { data: parsed ?? null };
}

export async function getAgroTools(): Promise<{
  tools: McpToolSchema[];
  serverUnavailable: boolean;
}> {
  if (cachedTools && cachedTools.length > 0) {
    return { tools: cachedTools, serverUnavailable: false };
  }

  try {
    const response = await withMcpClient((client) => client.listTools());
    const tools: McpToolSchema[] = (response.tools ?? []).map((tool) => ({
      name: tool.name,
      description: tool.description,
      inputSchema: (tool.inputSchema ?? {
        type: "object",
        properties: {},
      }) as Record<string, unknown>,
    }));

    if (tools.length > 0) {
      cachedTools = tools;
      globalCache.__agroToolsCache = tools;
    }

    return { tools, serverUnavailable: false };
  } catch (err) {
    console.warn("[AgroMCP] list_tools failed:", err);
    return { tools: [], serverUnavailable: true };
  }
}

export async function callAgroTool<T = unknown>(
  name: string,
  args: Record<string, unknown>
): Promise<AgroToolResponse<T>> {
  const key = makeCacheKey(name, args);
  const now = Date.now();
  const existing = resultCache.get(key);

  if (existing && existing.expiresAt > now) {
    return {
      ok: !existing.error,
      serverUnavailable: false,
      cached: true,
      data: (existing.data as T) ?? null,
      error: existing.error,
    };
  }

  // Ensure tool schemas have been discovered via list_tools() without hardcoding
  const { tools, serverUnavailable } = await getAgroTools();
  if (serverUnavailable) {
    return {
      ok: false,
      serverUnavailable: true,
      cached: false,
      data: null,
      error: "Live AgroLLaMA data is currently unavailable.",
    };
  }

  const matched = tools.find((t) => t.name === name);
  if (!matched) {
    return {
      ok: false,
      serverUnavailable: false,
      cached: false,
      data: null,
      error: `Tool "${name}" is not available on AgroLLaMA MCP server.`,
    };
  }

  try {
    const rawResult = await withMcpClient((client) =>
      client.callTool({ name, arguments: args })
    );
    const { data, toolError } = parseToolPayload(rawResult);

    resultCache.set(key, {
      data,
      error: toolError,
      expiresAt: now + CACHE_TTL_MS,
    });

    return {
      ok: !toolError,
      serverUnavailable: false,
      cached: false,
      data: (data as T) ?? null,
      error: toolError,
    };
  } catch (err) {
    console.warn(`[AgroMCP] callTool(${name}) failed:`, err);
    return {
      ok: false,
      serverUnavailable: true,
      cached: false,
      data: null,
      error: "Live AgroLLaMA data is currently unavailable.",
    };
  }
}
