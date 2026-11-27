import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getGeminiApiKey } from "@/lib/env";
import {
  geminiStreamGenerateContent,
  sanitizeGeminiSchema,
  type GeminiContent,
  type GeminiPart,
  type GeminiToolDeclaration,
} from "@/lib/gemini";
import { callAgroTool, getAgroTools } from "@/lib/mcp-client";
import { getMandiPrices } from "@/lib/mandi-prices";

const ChatRequestSchema = z.object({
  message: z.string().trim().min(1, "Please enter a message").max(2000),
  latitude: z.number().min(-90).max(90).optional(),
  longitude: z.number().min(-180).max(180).optional(),
});

const MandiInputSchema = z.object({
  crop: z.string().trim().min(1),
});

export interface RecordedToolUse {
  name: string;
  input: Record<string, unknown>;
  result: unknown;
  isError: boolean;
}

const LOCAL_MANDI_TOOL: GeminiToolDeclaration = {
  name: "get_mandi_prices",
  description:
    "Get recent mock Madhya Pradesh mandi market prices (min, modal, max in INR per quintal) for a crop.",
  parameters: {
    type: "object",
    properties: {
      crop: {
        type: "string",
        description:
          "Crop name in English or Hindi (e.g., wheat, soybean, chana, onion, garlic).",
      },
    },
    required: ["crop"],
  },
};

function safeParseToolCalls(json: string | null): RecordedToolUse[] {
  if (!json) return [];
  try {
    const parsed = JSON.parse(json);
    return Array.isArray(parsed) ? (parsed as RecordedToolUse[]) : [];
  } catch {
    return [];
  }
}

export async function GET() {
  const rows = await prisma.chatMessage.findMany({
    orderBy: { createdAt: "asc" },
    take: 100,
  });

  const messages = rows.map((row) => ({
    id: row.id,
    role: row.role as "user" | "assistant",
    content: row.content,
    toolsUsed: safeParseToolCalls(row.toolCallsJson),
    createdAt: row.createdAt.toISOString(),
  }));

  return NextResponse.json({ messages });
}

export async function DELETE() {
  await prisma.chatMessage.deleteMany();
  return NextResponse.json({ ok: true });
}

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = ChatRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Invalid chat message",
        details: parsed.error.flatten().fieldErrors,
      },
      { status: 400 }
    );
  }

  if (!getGeminiApiKey()) {
    return NextResponse.json(
      {
        error:
          "GEMINI_API_KEY is not configured in .env. Add your free Gemini API key to use AI Chat.",
      },
      { status: 503 }
    );
  }

  const { message, latitude, longitude } = parsed.data;
  const lat = latitude ?? 23.2599;
  const lon = longitude ?? 77.4126;

  // Load recent history before saving new user turn
  const priorRows = await prisma.chatMessage.findMany({
    orderBy: { createdAt: "desc" },
    take: 16,
  });
  priorRows.reverse();

  await prisma.chatMessage.create({
    data: {
      role: "user",
      content: message,
    },
  });

  // Discover AgroLLaMA tools dynamically via list_tools()
  const { tools: agroTools, serverUnavailable } = await getAgroTools();

  const geminiTools: GeminiToolDeclaration[] = [
    ...agroTools.map((tool) => ({
      name: tool.name,
      description: tool.description ?? `AgroLLaMA tool: ${tool.name}`,
      parameters: sanitizeGeminiSchema(tool.inputSchema),
    })),
    LOCAL_MANDI_TOOL,
  ];

  const systemPrompt = [
    "You are KisanSaathi, a friendly farming assistant for Indian farmers. Reply in the user's language in short simple sentences. Always use tools for weather, soil, crop advice and prices; never invent data. If a tool returns an error, say so plainly. You give guidance only.",
    `Saved farm coordinates: latitude ${lat}, longitude ${lon}. Use these coordinates automatically whenever calling location-based tools unless the user asks about a different place.`,
    serverUnavailable
      ? "Note: Live AgroLLaMA MCP tools are currently unreachable. Only get_mandi_prices is available right now. If the user asks for live weather, soil, risk, season, or crop scores, say plainly that live AgroLLaMA data is unavailable."
      : "",
  ]
    .filter(Boolean)
    .join("\n\n");

  // Build valid alternating Gemini contents starting with user
  const contents: GeminiContent[] = [];
  for (const row of priorRows) {
    const role: "user" | "model" = row.role === "assistant" ? "model" : "user";
    const last = contents[contents.length - 1];
    if (last && last.role === role) {
      last.parts.push({ text: `\n${row.content}` });
    } else {
      contents.push({ role, parts: [{ text: row.content }] });
    }
  }
  if (contents[0]?.role === "model") {
    contents.shift();
  }
  const lastTurn = contents[contents.length - 1];
  if (lastTurn?.role === "user") {
    lastTurn.parts.push({ text: `\n${message}` });
  } else {
    contents.push({ role: "user", parts: [{ text: message }] });
  }

  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      const sendEvent = (payload: Record<string, unknown>) => {
        controller.enqueue(
          encoder.encode(`data: ${JSON.stringify(payload)}\n\n`)
        );
      };

      const toolsUsed: RecordedToolUse[] = [];
      let fullReply = "";

      try {
        for (let round = 0; round < 8; round++) {
          if (round > 0 && fullReply.length > 0 && !fullReply.endsWith("\n")) {
            fullReply += "\n\n";
            sendEvent({ type: "text", text: "\n\n" });
          }

          const result = await geminiStreamGenerateContent({
            systemPrompt,
            contents,
            tools: geminiTools,
            maxOutputTokens: 4096,
            onTextDelta: (delta) => {
              fullReply += delta;
              sendEvent({ type: "text", text: delta });
            },
          });

          const functionCalls = result.parts.filter(
            (part): part is GeminiPart & { functionCall: NonNullable<GeminiPart["functionCall"]> } =>
              Boolean(part.functionCall)
          );

          if (functionCalls.length === 0) {
            break;
          }

          contents.push({
            role: "model",
            parts: result.parts,
          });

          const responseParts: GeminiPart[] = [];

          for (const part of functionCalls) {
            const { name, args } = part.functionCall;
            const rawInput =
              args && typeof args === "object" ? args : {};

            let toolOutput: unknown;
            let isError = false;

            if (name === "get_mandi_prices") {
              const parsedMandi = MandiInputSchema.safeParse(rawInput);
              if (!parsedMandi.success) {
                isError = true;
                toolOutput = { error: "Missing or invalid crop name." };
              } else {
                toolOutput = getMandiPrices(parsedMandi.data.crop);
              }
            } else {
              const mcpRes = await callAgroTool(name, rawInput);
              if (!mcpRes.ok) {
                isError = true;
                toolOutput = {
                  error:
                    mcpRes.error ??
                    "Live AgroLLaMA data is currently unavailable.",
                  data: mcpRes.data,
                };
              } else {
                toolOutput = mcpRes.data;
              }
            }

            const recorded: RecordedToolUse = {
              name,
              input: rawInput,
              result: toolOutput,
              isError,
            };
            toolsUsed.push(recorded);
            sendEvent({ type: "tool", tool: recorded });

            responseParts.push({
              functionResponse: {
                name,
                response:
                  toolOutput && typeof toolOutput === "object" && !Array.isArray(toolOutput)
                    ? (toolOutput as Record<string, unknown>)
                    : { result: toolOutput },
              },
            });
          }

          contents.push({
            role: "user",
            parts: responseParts,
          });
        }

        const finalContent =
          fullReply.trim() ||
          "I checked the tools, but could not generate a full answer. Please try asking again.";

        const saved = await prisma.chatMessage.create({
          data: {
            role: "assistant",
            content: finalContent,
            toolCallsJson:
              toolsUsed.length > 0 ? JSON.stringify(toolsUsed) : null,
          },
        });

        sendEvent({
          type: "done",
          messageId: saved.id,
          toolsUsed,
        });
      } catch (err) {
        console.error("[Chat API] Gemini stream error:", err);
        sendEvent({
          type: "error",
          error: "Something went wrong while talking to KisanSaathi AI.",
        });
      } finally {
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
