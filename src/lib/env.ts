export function getAgroMcpUrl(): string {
  return process.env.AGRO_MCP_URL?.trim() || "http://127.0.0.1:8001/mcp";
}

export function getGeminiApiKey(): string | undefined {
  const key = process.env.GEMINI_API_KEY?.trim();
  return key ? key : undefined;
}
