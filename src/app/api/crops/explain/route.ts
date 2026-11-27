import { NextResponse } from "next/server";
import { z } from "zod";
import { getGeminiApiKey } from "@/lib/env";
import { geminiGenerateContent } from "@/lib/gemini";

const ExplainRequestSchema = z.object({
  language: z.enum(["en", "hi"]),
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  season: z.unknown().optional(),
  soil: z.unknown().optional(),
  topCrops: z
    .array(
      z.object({
        name: z.string().min(1),
        score: z.number(),
        plantableNow: z.boolean(),
        subScores: z.object({
          rainfall: z.number().nullable(),
          temperature: z.number().nullable(),
          soil: z.number().nullable(),
          season: z.number().nullable(),
          riskMatch: z.number().nullable(),
        }),
      })
    )
    .min(1)
    .max(3),
});

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = ExplainRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Invalid request payload",
        details: parsed.error.flatten().fieldErrors,
      },
      { status: 400 }
    );
  }

  if (!getGeminiApiKey()) {
    return NextResponse.json({
      ok: false,
      missingKey: true,
      explanation: null,
      message:
        "GEMINI_API_KEY is not configured. Add it to .env to see AI crop explanations.",
    });
  }

  const { language, latitude, longitude, season, soil, topCrops } = parsed.data;

  const langInstruction =
    language === "hi"
      ? "Write in simple, everyday Hindi (Devanagari script) that a farmer in Madhya Pradesh can easily understand. Keep sentences short."
      : "Write in simple, clear English that a farmer can easily understand. Keep sentences short.";

  const prompt = `You are KisanSaathi, a friendly farming advisor for Indian farmers.
Explain why these top ${topCrops.length} crops fit this farm location (${latitude.toFixed(3)}, ${longitude.toFixed(3)}).

Season context: ${JSON.stringify(season ?? "Not available")}
Soil context: ${JSON.stringify(soil ?? "Outside MP or unavailable")}
Top recommended crops and scores (out of 100):
${JSON.stringify(topCrops, null, 2)}

Instructions:
- ${langInstruction}
- Format as 3 short numbered bullet points (one for each crop in order).
- For each crop: state whether it is good to plant now, why it fits the weather/soil/season, and one simple practical tip.
- Do not invent numbers that are not in the data above.`;

  try {
    const { text } = await geminiGenerateContent({
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      maxOutputTokens: 4096,
    });

    return NextResponse.json({
      ok: true,
      missingKey: false,
      language,
      explanation: text,
    });
  } catch (err) {
    console.error("[Crops Explain] Gemini error:", err);
    return NextResponse.json(
      {
        ok: false,
        missingKey: false,
        explanation: null,
        message: "Could not generate AI explanation right now. Please try again.",
      },
      { status: 502 }
    );
  }
}
