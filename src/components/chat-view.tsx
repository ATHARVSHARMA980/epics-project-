"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Bot,
  ChevronDown,
  ChevronUp,
  MapPin,
  Mic,
  MicOff,
  Send,
  Trash2,
  User,
  Wrench,
} from "lucide-react";
import { useAppContext } from "./app-context";
import { Button } from "./ui/button";
import { Card, CardContent } from "./ui/card";
import { Badge } from "./ui/badge";
import { Skeleton } from "./ui/skeleton";

interface ToolUseEntry {
  name: string;
  input: Record<string, unknown>;
  result: unknown;
  isError: boolean;
}

interface ChatItem {
  id: string;
  role: "user" | "assistant";
  content: string;
  toolsUsed?: ToolUseEntry[];
}

type SpeechLang = "hi-IN" | "en-IN";

interface BrowserSpeechRecognition {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: ((event: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionCtor = new () => BrowserSpeechRecognition;

const SAMPLE_PROMPTS = [
  "What is the weather and risk for my farm today?",
  "मेरी ज़मीन के लिए अभी कौन सी फसल अच्छी है?",
  "Soybean aur Wheat ka mandi bhav kya hai?",
];

function ToolsUsedPanel({ tools }: { tools: ToolUseEntry[] }) {
  const [open, setOpen] = useState(false);

  if (!tools || tools.length === 0) return null;

  return (
    <div className="mt-2 rounded-xl border bg-muted/50">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="flex w-full items-center justify-between px-3 py-2 text-xs font-bold text-muted-foreground hover:text-foreground"
      >
        <span className="flex items-center gap-1.5">
          <Wrench className="h-3.5 w-3.5 text-primary" />
          Tools used ({tools.length})
        </span>
        {open ? (
          <ChevronUp className="h-4 w-4" />
        ) : (
          <ChevronDown className="h-4 w-4" />
        )}
      </button>
      {open && (
        <div className="space-y-2 border-t px-3 py-2.5">
          {tools.map((tool, idx) => (
            <div
              key={`${tool.name}-${idx}`}
              className="rounded-lg border bg-card p-2.5 text-xs"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono font-bold text-foreground">
                  {tool.name}
                </span>
                <Badge variant={tool.isError ? "danger" : "success"}>
                  {tool.isError ? "Error" : "OK"}
                </Badge>
              </div>
              <div className="mt-1.5">
                <span className="font-semibold text-muted-foreground">
                  Arguments:
                </span>
                <pre className="mt-0.5 overflow-x-auto rounded bg-muted p-1.5 font-mono text-[11px]">
                  {JSON.stringify(tool.input, null, 2)}
                </pre>
              </div>
              <div className="mt-1.5">
                <span className="font-semibold text-muted-foreground">
                  Result:
                </span>
                <pre className="mt-0.5 max-h-40 overflow-auto rounded bg-muted p-1.5 font-mono text-[11px]">
                  {JSON.stringify(tool.result, null, 2)}
                </pre>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export function ChatView() {
  const { location } = useAppContext();
  const [messages, setMessages] = useState<ChatItem[]>([]);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Voice input state (Web Speech API)
  const [speechLang, setSpeechLang] = useState<SpeechLang>("hi-IN");
  const [speechSupported, setSpeechSupported] = useState(false);
  const [listening, setListening] = useState(false);
  const recognitionRef = useRef<BrowserSpeechRecognition | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const win = window as unknown as {
      SpeechRecognition?: SpeechRecognitionCtor;
      webkitSpeechRecognition?: SpeechRecognitionCtor;
    };
    setSpeechSupported(
      Boolean(win.SpeechRecognition || win.webkitSpeechRecognition)
    );
  }, []);

  const loadHistory = useCallback(async () => {
    setHistoryLoading(true);
    try {
      const res = await fetch("/api/chat");
      if (res.ok) {
        const json = (await res.json()) as { messages?: ChatItem[] };
        setMessages(json.messages ?? []);
      }
    } catch {
      // Ignore initial history failure
    } finally {
      setHistoryLoading(false);
    }
  }, []);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, sending]);

  const toggleVoiceInput = () => {
    if (listening && recognitionRef.current) {
      recognitionRef.current.stop();
      setListening(false);
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: SpeechRecognitionCtor;
      webkitSpeechRecognition?: SpeechRecognitionCtor;
    };
    const Ctor = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!Ctor) {
      setErrorMsg("Voice input is not supported in this browser.");
      return;
    }

    setErrorMsg(null);
    const recognition = new Ctor();
    recognition.lang = speechLang;
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    recognition.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript?.trim();
      if (transcript) {
        setInput((prev) => (prev ? `${prev} ${transcript}` : transcript));
      }
    };

    recognition.onerror = (event) => {
      setListening(false);
      if (event.error !== "aborted") {
        setErrorMsg(`Voice recognition error: ${event.error}`);
      }
    };

    recognition.onend = () => {
      setListening(false);
    };

    recognitionRef.current = recognition;
    setListening(true);
    recognition.start();
  };

  const sendMessage = async (textOverride?: string) => {
    const text = (textOverride ?? input).trim();
    if (!text || sending) return;

    setErrorMsg(null);
    if (!textOverride) setInput("");

    const tempUserId = `user-${Date.now()}`;
    const tempAssistantId = `assistant-${Date.now()}`;

    setMessages((prev) => [
      ...prev,
      { id: tempUserId, role: "user", content: text },
      { id: tempAssistantId, role: "assistant", content: "", toolsUsed: [] },
    ]);
    setSending(true);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: text,
          latitude: location.latitude,
          longitude: location.longitude,
        }),
      });

      if (!res.ok || !res.body) {
        let serverError = "Failed to get response from KisanSaathi AI.";
        try {
          const errJson = (await res.json()) as { error?: string };
          if (errJson.error) serverError = errJson.error;
        } catch {
          // Ignore JSON parse error
        }
        setErrorMsg(serverError);
        setMessages((prev) =>
          prev.filter((m) => m.id !== tempAssistantId && m.id !== tempUserId)
        );
        return;
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const events = buffer.split("\n\n");
        buffer = events.pop() ?? "";

        for (const rawEvent of events) {
          const line = rawEvent
            .split("\n")
            .find((l) => l.startsWith("data: "));
          if (!line) continue;

          try {
            const payload = JSON.parse(line.slice(6)) as {
              type: string;
              text?: string;
              tool?: ToolUseEntry;
              messageId?: string;
              toolsUsed?: ToolUseEntry[];
              error?: string;
            };

            if (payload.type === "text" && payload.text) {
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === tempAssistantId
                    ? { ...m, content: m.content + payload.text }
                    : m
                )
              );
            } else if (payload.type === "tool" && payload.tool) {
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === tempAssistantId
                    ? {
                        ...m,
                        toolsUsed: [...(m.toolsUsed ?? []), payload.tool!],
                      }
                    : m
                )
              );
            } else if (payload.type === "done") {
              setMessages((prev) =>
                prev.map((m) =>
                  m.id === tempAssistantId
                    ? {
                        ...m,
                        id: payload.messageId ?? m.id,
                        toolsUsed: payload.toolsUsed ?? m.toolsUsed,
                      }
                    : m
                )
              );
            } else if (payload.type === "error") {
              setErrorMsg(payload.error ?? "Chat stream error");
            }
          } catch {
            // Ignore malformed SSE chunk
          }
        }
      }
    } catch {
      setErrorMsg("Network error while sending message.");
      setMessages((prev) => prev.filter((m) => m.id !== tempAssistantId));
    } finally {
      setSending(false);
    }
  };

  const handleClearChat = async () => {
    if (sending) return;
    await fetch("/api/chat", { method: "DELETE" });
    setMessages([]);
    setErrorMsg(null);
  };

  return (
    <div className="flex flex-col gap-3">
      {/* Top Info Bar */}
      <Card>
        <CardContent className="flex flex-wrap items-center justify-between gap-2 p-3.5">
          <div>
            <h1 className="flex items-center gap-2 text-lg font-extrabold text-foreground">
              <Bot className="h-5 w-5 text-primary" />
              KisanSaathi AI Chat
            </h1>
            <p className="flex items-center gap-1 text-xs text-muted-foreground">
              <MapPin className="h-3.5 w-3.5 text-primary" />
              Using farm pin {location.latitude.toFixed(3)},{" "}
              {location.longitude.toFixed(3)} • Guidance only
            </p>
          </div>
          {messages.length > 0 && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleClearChat}
              disabled={sending}
            >
              <Trash2 className="h-4 w-4" />
              Clear
            </Button>
          )}
        </CardContent>
      </Card>

      {/* Message List */}
      <Card className="min-h-[380px] max-h-[58vh] overflow-y-auto">
        <CardContent className="space-y-4 p-4">
          {historyLoading ? (
            <div className="space-y-3">
              <Skeleton className="h-12 w-3/4" />
              <Skeleton className="ml-auto h-10 w-2/3" />
              <Skeleton className="h-16 w-4/5" />
            </div>
          ) : messages.length === 0 ? (
            <div className="space-y-3 py-6 text-center">
              <p className="text-base font-bold text-foreground">
                Ask anything about weather, soil, crops, or mandi prices!
              </p>
              <p className="text-sm text-muted-foreground">
                Speak in Hindi or English, or tap a sample question below:
              </p>
              <div className="flex flex-wrap justify-center gap-2 pt-1">
                {SAMPLE_PROMPTS.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => sendMessage(prompt)}
                    className="rounded-xl border bg-muted/60 px-3 py-2 text-left text-xs font-semibold text-foreground transition-colors hover:bg-primary/10 hover:text-primary"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg) => {
              const isUser = msg.role === "user";
              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${isUser ? "items-end" : "items-start"}`}
                >
                  <div
                    className={`flex max-w-[90%] items-start gap-2.5 sm:max-w-[80%] ${
                      isUser ? "flex-row-reverse" : "flex-row"
                    }`}
                  >
                    <div
                      className={`mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${
                        isUser
                          ? "bg-primary text-primary-foreground"
                          : "bg-emerald-100 text-emerald-900"
                      }`}
                    >
                      {isUser ? (
                        <User className="h-4 w-4" />
                      ) : (
                        <Bot className="h-4 w-4" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div
                        className={`whitespace-pre-wrap rounded-2xl px-4 py-3 text-sm leading-relaxed shadow-sm ${
                          isUser
                            ? "bg-primary text-primary-foreground"
                            : "border bg-card text-foreground"
                        }`}
                      >
                        {msg.content ||
                          (sending && !isUser ? "Checking tools..." : "")}
                      </div>
                      {!isUser && msg.toolsUsed && msg.toolsUsed.length > 0 && (
                        <ToolsUsedPanel tools={msg.toolsUsed} />
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          )}
          <div ref={bottomRef} />
        </CardContent>
      </Card>

      {errorMsg && (
        <p className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm font-medium text-red-900">
          {errorMsg}
        </p>
      )}

      {/* Voice + Input Composer */}
      <Card>
        <CardContent className="space-y-3 p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-semibold text-muted-foreground">
                Voice language:
              </span>
              <button
                type="button"
                onClick={() => setSpeechLang("hi-IN")}
                className={`rounded-lg px-2.5 py-1 text-xs font-bold transition-colors ${
                  speechLang === "hi-IN"
                    ? "bg-primary text-primary-foreground"
                    : "bg-muted text-muted-foreground"
                }`}
              >
                हिंदी (hi-IN)
              </button>
              <button
                type="button"
                onClick={() => setSpeechLang("en-IN")}
                className={`rounded-lg px-2.5 py-1 text-xs font-bold transition-colors ${
                  speechLang === "en-IN"
                    ? "bg-primary text-primary-foreground"
                    : "bg-muted text-muted-foreground"
                }`}
              >
                English (en-IN)
              </button>
            </div>
            {listening && (
              <Badge variant="danger" className="animate-pulse">
                Listening ({speechLang})...
              </Badge>
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage();
            }}
            className="flex items-center gap-2"
          >
            <Button
              type="button"
              variant={listening ? "destructive" : "outline"}
              size="icon"
              onClick={toggleVoiceInput}
              disabled={!speechSupported || sending}
              title={
                speechSupported
                  ? "Speak your question"
                  : "Voice input unsupported in this browser"
              }
              aria-label="Voice input"
              className="h-12 w-12 shrink-0"
            >
              {listening ? (
                <MicOff className="h-5 w-5" />
              ) : (
                <Mic className="h-5 w-5" />
              )}
            </Button>

            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask in Hindi or English..."
              disabled={sending}
              className="h-12 flex-1 rounded-xl border bg-background px-4 text-base outline-none focus:ring-2 focus:ring-ring"
            />

            <Button
              type="submit"
              disabled={sending || !input.trim()}
              className="h-12 shrink-0 px-4"
            >
              <Send className="h-5 w-5" />
              <span className="hidden sm:inline">Send</span>
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
