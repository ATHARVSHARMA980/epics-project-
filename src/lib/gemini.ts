import { getGeminiApiKey } from "./env";

export const GEMINI_MODEL =
  process.env.GEMINI_MODEL?.trim() || "gemini-3-flash-preview";

const FALLBACK_MODELS = [
  "gemini-3-flash-preview",
  "gemini-3.5-flash-lite",
  "gemini-flash-lite-latest",
  "gemini-3.1-flash-lite",
];

const REQUEST_TIMEOUT_MS = 25000;

function getCandidateModels(): string[] {
  const primary = GEMINI_MODEL;
  return [primary, ...FALLBACK_MODELS.filter((m) => m !== primary)];
}

function isRetryableStatus(status: number, message?: string): boolean {
  if (status === 429 || status === 503 || status === 404) return true;
  if (status === 400 && message && /no longer available/i.test(message)) {
    return true;
  }
  return false;
}

const GEMINI_API_BASE = "https://generativelanguage.googleapis.com/v1beta";

export interface GeminiPart {
  text?: string;
  thought?: boolean;
  thoughtSignature?: string;
  inlineData?: {
    mimeType: string;
    data: string;
  };
  functionCall?: {
    name: string;
    args?: Record<string, unknown>;
  };
  functionResponse?: {
    name: string;
    response: Record<string, unknown>;
  };
}

export interface GeminiContent {
  role: "user" | "model";
  parts: GeminiPart[];
}

export interface GeminiToolDeclaration {
  name: string;
  description: string;
  parameters: Record<string, unknown>;
}

interface GeminiCandidate {
  content?: {
    role?: string;
    parts?: GeminiPart[];
  };
  finishReason?: string;
}

interface GeminiResponsePayload {
  candidates?: GeminiCandidate[];
  error?: {
    code?: number;
    message?: string;
    status?: string;
  };
}

const SUPPORTED_SCHEMA_KEYS = new Set([
  "type",
  "format",
  "description",
  "nullable",
  "enum",
  "items",
  "properties",
  "required",
]);

export function sanitizeGeminiSchema(schema: unknown): Record<string, unknown> {
  if (!schema || typeof schema !== "object" || Array.isArray(schema)) {
    return { type: "object", properties: {} };
  }

  const input = schema as Record<string, unknown>;
  const out: Record<string, unknown> = {};

  for (const [key, val] of Object.entries(input)) {
    if (!SUPPORTED_SCHEMA_KEYS.has(key) || val === undefined) continue;

    if (key === "type") {
      if (Array.isArray(val)) {
        const nonNull = val.find((t) => t !== "null");
        out.type = typeof nonNull === "string" ? nonNull : "string";
      } else if (typeof val === "string") {
        out.type = val;
      }
      continue;
    }

    if (key === "properties" && val && typeof val === "object") {
      const propsOut: Record<string, unknown> = {};
      for (const [propName, propSchema] of Object.entries(
        val as Record<string, unknown>
      )) {
        propsOut[propName] = sanitizeGeminiSchema(propSchema);
      }
      out.properties = propsOut;
      continue;
    }

    if (key === "items") {
      out.items = sanitizeGeminiSchema(val);
      continue;
    }

    out[key] = val;
  }

  if (!out.type) {
    out.type = out.properties ? "object" : "string";
  }

  return out;
}

export async function geminiGenerateContent(opts: {
  systemPrompt?: string;
  contents: GeminiContent[];
  tools?: GeminiToolDeclaration[];
  responseMimeType?: string;
  maxOutputTokens?: number;
}): Promise<{ parts: GeminiPart[]; text: string }> {
  const apiKey = getGeminiApiKey();
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not configured.");
  }

  const body: Record<string, unknown> = {
    contents: opts.contents,
    generationConfig: {
      maxOutputTokens: opts.maxOutputTokens ?? 4096,
      ...(opts.responseMimeType
        ? { responseMimeType: opts.responseMimeType }
        : {}),
    },
  };

  if (opts.systemPrompt) {
    body.systemInstruction = { parts: [{ text: opts.systemPrompt }] };
  }

  if (opts.tools && opts.tools.length > 0) {
    body.tools = [{ functionDeclarations: opts.tools }];
  }

  let lastError: Error | null = null;
  for (const model of getCandidateModels()) {
    try {
      const res = await fetch(
        `${GEMINI_API_BASE}/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
          signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        }
      );

      const json = (await res.json()) as GeminiResponsePayload;
      if (!res.ok || json.error) {
        const msg =
          json.error?.message || `Gemini API returned HTTP ${res.status}`;
        lastError = new Error(msg);
        if (isRetryableStatus(res.status, msg)) {
          continue;
        }
        throw lastError;
      }

      const parts = json.candidates?.[0]?.content?.parts ?? [];
      const text = parts
        .filter((p) => !p.thought && typeof p.text === "string")
        .map((p) => p.text as string)
        .join("")
        .trim();

      return { parts, text };
    } catch (err) {
      lastError = err instanceof Error ? err : new Error(String(err));
      if (
        lastError.name === "TimeoutError" ||
        lastError.name === "AbortError" ||
        lastError.message.includes("fetch failed")
      ) {
        continue;
      }
      throw lastError;
    }
  }

  throw lastError ?? new Error("All Gemini models failed.");
}

export async function geminiStreamGenerateContent(opts: {
  systemPrompt?: string;
  contents: GeminiContent[];
  tools?: GeminiToolDeclaration[];
  maxOutputTokens?: number;
  onTextDelta: (delta: string) => void;
}): Promise<{ parts: GeminiPart[]; text: string }> {
  const apiKey = getGeminiApiKey();
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not configured.");
  }

  const body: Record<string, unknown> = {
    contents: opts.contents,
    generationConfig: {
      maxOutputTokens: opts.maxOutputTokens ?? 4096,
    },
  };

  if (opts.systemPrompt) {
    body.systemInstruction = { parts: [{ text: opts.systemPrompt }] };
  }

  if (opts.tools && opts.tools.length > 0) {
    body.tools = [{ functionDeclarations: opts.tools }];
  }

  let res: Response | null = null;
  let lastErrMsg = "";
  for (const model of getCandidateModels()) {
    try {
      const attempt = await fetch(
        `${GEMINI_API_BASE}/models/${encodeURIComponent(model)}:streamGenerateContent?alt=sse&key=${encodeURIComponent(apiKey)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
          signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
        }
      );

      if (attempt.ok && attempt.body) {
        res = attempt;
        break;
      }

      lastErrMsg = await attempt.text().catch(() => "");
      if (!isRetryableStatus(attempt.status, lastErrMsg)) {
        throw new Error(
          `Gemini streaming API error (${attempt.status}): ${lastErrMsg.slice(0, 300)}`
        );
      }
    } catch (err) {
      const e = err instanceof Error ? err : new Error(String(err));
      lastErrMsg = e.message;
      if (
        e.name === "TimeoutError" ||
        e.name === "AbortError" ||
        e.message.includes("fetch failed")
      ) {
        continue;
      }
      throw e;
    }
  }

  if (!res || !res.body) {
    throw new Error(
      `Gemini streaming API error: ${lastErrMsg.slice(0, 300) || "All models unavailable"}`
    );
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  const collectedParts: GeminiPart[] = [];
  let collectedText = "";

  const processLine = (rawEvent: string) => {
    const dataLines = rawEvent
      .split(/\r?\n/)
      .filter((line) => line.startsWith("data:"))
      .map((line) => line.slice(5).trim())
      .filter(Boolean);

    if (dataLines.length === 0) return;
    const payloadStr = dataLines.join("\n");
    if (payloadStr === "[DONE]") return;

    const chunk = JSON.parse(payloadStr) as GeminiResponsePayload;
    if (chunk.error) {
      throw new Error(chunk.error.message || "Gemini stream chunk error");
    }

    const parts = chunk.candidates?.[0]?.content?.parts ?? [];
    for (const part of parts) {
      if (part.thought) {
        collectedParts.push(part);
        continue;
      }

      if (typeof part.text === "string" && part.text.length > 0) {
        collectedText += part.text;
        opts.onTextDelta(part.text);
        const last = collectedParts[collectedParts.length - 1];
        if (last && !last.thought && typeof last.text === "string" && !last.functionCall) {
          last.text += part.text;
          if (part.thoughtSignature) {
            last.thoughtSignature = part.thoughtSignature;
          }
        } else {
          collectedParts.push({ ...part });
        }
        continue;
      }

      if (part.functionCall) {
        collectedParts.push(part);
      }
    }
  };

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const events = buffer.split(/\r?\n\r?\n/);
    buffer = events.pop() ?? "";

    for (const ev of events) {
      processLine(ev);
    }
  }

  if (buffer.trim()) {
    processLine(buffer);
  }

  return { parts: collectedParts, text: collectedText };
}
