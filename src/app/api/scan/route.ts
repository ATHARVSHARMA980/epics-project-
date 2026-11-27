import { NextResponse } from "next/server";
import { z } from "zod";
import { getGeminiApiKey } from "@/lib/env";
import { geminiGenerateContent } from "@/lib/gemini";

const ALLOWED_MIME_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
] as const;

type AllowedMimeType = (typeof ALLOWED_MIME_TYPES)[number];

const FileMetaSchema = z.object({
  type: z.enum(ALLOWED_MIME_TYPES),
  size: z
    .number()
    .min(1, "Uploaded image is empty")
    .max(5 * 1024 * 1024, "Image must be under 5 MB"),
});

const StringOrList = z
  .union([z.string(), z.array(z.string())])
  .transform((val) =>
    Array.isArray(val)
      ? val.map((s) => s.trim()).filter(Boolean)
      : val
          .split(/\n|;/)
          .map((s) => s.replace(/^[-*•\d.)\s]+/, "").trim())
          .filter(Boolean)
  );

const GeminiScanSchema = z.object({
  isPlantLeaf: z.boolean().optional().default(true),
  unclearReason: z.string().nullable().optional(),
  crop: z.string().min(1),
  disease: z.string().min(1),
  confidence: z.union([z.number(), z.string()]),
  symptoms: StringOrList,
  organicTreatment: StringOrList,
  chemicalTreatment: StringOrList,
  prevention: StringOrList,
});

function extractJsonObject(rawText: string): unknown {
  const cleaned = rawText
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();

  try {
    return JSON.parse(cleaned);
  } catch {
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    if (start !== -1 && end > start) {
      return JSON.parse(cleaned.slice(start, end + 1));
    }
    throw new Error("Model did not return valid JSON");
  }
}

export async function POST(request: Request) {
  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json(
      { error: "Expected multipart/form-data with an image file" },
      { status: 400 }
    );
  }

  const fileEntry = formData.get("image");
  if (!(fileEntry instanceof File)) {
    return NextResponse.json(
      { error: "Please upload a leaf photo under field name 'image'." },
      { status: 400 }
    );
  }

  const normalizedType =
    fileEntry.type === "image/jpg" ? "image/jpeg" : fileEntry.type;

  const metaParsed = FileMetaSchema.safeParse({
    type: normalizedType,
    size: fileEntry.size,
  });

  if (!metaParsed.success) {
    return NextResponse.json(
      {
        error:
          "Please upload a valid JPG, PNG, WEBP, or GIF image under 5 MB.",
        details: metaParsed.error.flatten().fieldErrors,
      },
      { status: 400 }
    );
  }

  if (!getGeminiApiKey()) {
    return NextResponse.json(
      {
        error:
          "GEMINI_API_KEY is not configured in .env. Add your key to use Leaf Disease Scan.",
      },
      { status: 503 }
    );
  }

  const arrayBuffer = await fileEntry.arrayBuffer();
  const base64 = Buffer.from(arrayBuffer).toString("base64");
  const mediaType = metaParsed.data.type as AllowedMimeType;

  const systemPrompt = `You are KisanSaathi Plant Doctor, an agricultural plant pathology assistant for Indian farmers.
Analyze the uploaded photo and respond with ONLY a valid JSON object using these exact keys:
{
  "isPlantLeaf": boolean,
  "unclearReason": string | null,
  "crop": string,
  "disease": string,
  "confidence": number,
  "symptoms": string[],
  "organicTreatment": string[],
  "chemicalTreatment": string[],
  "prevention": string[]
}

Rules:
- If the image is NOT a plant/leaf or is too blurry/dark/far away to assess, set "isPlantLeaf": false, "crop": "Unknown", "disease": "Not a plant / Unclear photo", "confidence": 0, explain the issue in "unclearReason", and keep arrays empty [].
- If it IS a healthy leaf, set "isPlantLeaf": true, "disease": "Healthy Leaf (No disease detected)", give confidence (0-100), and provide simple preventive tips.
- Use short, simple farmer-friendly sentences for symptoms, organicTreatment, chemicalTreatment, and prevention.
- Keep "confidence" as a number from 0 to 100.`;

  try {
    const { text: rawText } = await geminiGenerateContent({
      systemPrompt,
      responseMimeType: "application/json",
      maxOutputTokens: 4096,
      contents: [
        {
          role: "user",
          parts: [
            {
              inlineData: {
                mimeType: mediaType,
                data: base64,
              },
            },
            {
              text: "Inspect this leaf photo and return the strict JSON diagnosis.",
            },
          ],
        },
      ],
    });

    const parsedJson = extractJsonObject(rawText);
    const validated = GeminiScanSchema.safeParse(parsedJson);

    if (!validated.success) {
      return NextResponse.json(
        {
          error: "Could not parse a valid diagnosis from the model response.",
        },
        { status: 502 }
      );
    }

    const d = validated.data;
    const isNotPlantOrUnclear =
      d.isPlantLeaf === false ||
      d.disease.toLowerCase().includes("not a plant") ||
      d.disease.toLowerCase().includes("unclear");

    return NextResponse.json({
      isPlantLeaf: !isNotPlantOrUnclear,
      unclearReason: d.unclearReason ?? null,
      result: {
        crop: d.crop,
        disease: d.disease,
        confidence: d.confidence,
        symptoms: d.symptoms,
        organicTreatment: d.organicTreatment,
        chemicalTreatment: d.chemicalTreatment,
        prevention: d.prevention,
      },
    });
  } catch (err) {
    console.error("[Scan API] Gemini Vision error:", err);
    return NextResponse.json(
      {
        error: "Failed to analyze photo with Gemini Vision. Please try again.",
      },
      { status: 502 }
    );
  }
}
