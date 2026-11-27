import { NextResponse } from "next/server";
import { z } from "zod";
import { callAgroTool } from "@/lib/mcp-client";

const CoordinatesSchema = z.object({
  latitude: z.coerce.number().min(-90).max(90),
  longitude: z.coerce.number().min(-180).max(180),
});

export interface CropSubScores {
  rainfall: number | null;
  temperature: number | null;
  soil: number | null;
  season: number | null;
  riskMatch: number | null;
}

export interface NormalizedCrop {
  name: string;
  score: number;
  plantableNow: boolean;
  subScores: CropSubScores;
  notes?: string;
}

function toPercent(value: unknown): number | null {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    if (typeof value === "string") {
      const parsed = Number(value);
      if (!Number.isFinite(parsed)) return null;
      return toPercent(parsed);
    }
    return null;
  }
  if (value >= 0 && value <= 1) {
    return Math.round(value * 100);
  }
  return Math.max(0, Math.min(100, Math.round(value)));
}

function pickNumber(
  obj: Record<string, unknown>,
  keys: string[]
): number | null {
  for (const key of keys) {
    if (obj[key] !== undefined && obj[key] !== null) {
      const pct = toPercent(obj[key]);
      if (pct !== null) return pct;
    }
  }
  return null;
}

function pickBoolean(
  obj: Record<string, unknown>,
  keys: string[]
): boolean | null {
  for (const key of keys) {
    const v = obj[key];
    if (typeof v === "boolean") return v;
    if (typeof v === "string") {
      const lower = v.toLowerCase().trim();
      if (lower === "true" || lower === "yes") return true;
      if (lower === "false" || lower === "no") return false;
    }
  }
  return null;
}

function normalizeCropItem(
  item: Record<string, unknown>,
  fallbackName?: string
): NormalizedCrop {
  const name =
    (typeof item.crop === "string" && item.crop) ||
    (typeof item.crop_name === "string" && item.crop_name) ||
    (typeof item.name === "string" && item.name) ||
    fallbackName ||
    "Unknown Crop";

  const nestedSub =
    (item.sub_scores as Record<string, unknown> | undefined) ??
    (item.subscores as Record<string, unknown> | undefined) ??
    (item.breakdown as Record<string, unknown> | undefined) ??
    (item.factors as Record<string, unknown> | undefined) ??
    (item.scores as Record<string, unknown> | undefined) ??
    {};

  const combined = { ...item, ...nestedSub };

  const subScores: CropSubScores = {
    rainfall: pickNumber(combined, [
      "rainfall",
      "rainfall_score",
      "rainfall_match",
      "rain",
      "rain_score",
    ]),
    temperature: pickNumber(combined, [
      "temperature",
      "temperature_score",
      "temperature_match",
      "temp",
      "temp_score",
    ]),
    soil: pickNumber(combined, [
      "soil",
      "soil_score",
      "soil_match",
      "soil_type_match",
    ]),
    season: pickNumber(combined, [
      "season",
      "season_score",
      "season_match",
      "seasonal_fit",
      "season_alignment",
    ]),
    riskMatch: pickNumber(combined, [
      "risk_match",
      "risk_score",
      "risk",
      "risk_suitability",
      "risk_penalty",
    ]),
  };

  const overall =
    pickNumber(item, [
      "score",
      "total_score",
      "overall_score",
      "suitability_score",
      "final_score",
      "match_score",
    ]) ?? 0;

  const explicitPlantable = pickBoolean(item, [
    "plantable_now",
    "plantable",
    "is_plantable",
    "suitable_now",
    "can_plant_now",
  ]);

  const plantableNow =
    explicitPlantable !== null
      ? explicitPlantable
      : (subScores.season ?? overall) >= 60 && overall >= 50;

  const notes =
    typeof item.reason === "string"
      ? item.reason
      : typeof item.notes === "string"
        ? item.notes
        : undefined;

  return {
    name,
    score: overall,
    plantableNow,
    subScores,
    notes,
  };
}

function normalizeCropList(rawData: unknown): NormalizedCrop[] {
  if (!rawData) return [];

  let items: Array<{ item: Record<string, unknown>; fallbackName?: string }> = [];

  if (Array.isArray(rawData)) {
    items = rawData
      .filter((x): x is Record<string, unknown> => Boolean(x && typeof x === "object"))
      .map((item) => ({ item }));
  } else if (typeof rawData === "object") {
    const rec = rawData as Record<string, unknown>;
    const listCandidate =
      rec.crops ??
      rec.recommendations ??
      rec.results ??
      rec.crop_scores ??
      rec.scores ??
      rec.ranked_crops;

    if (Array.isArray(listCandidate)) {
      items = listCandidate
        .filter((x): x is Record<string, unknown> => Boolean(x && typeof x === "object"))
        .map((item) => ({ item }));
    } else if (listCandidate && typeof listCandidate === "object") {
      items = Object.entries(listCandidate as Record<string, unknown>)
        .filter(([, val]) => Boolean(val && typeof val === "object"))
        .map(([key, val]) => ({
          item: val as Record<string, unknown>,
          fallbackName: key,
        }));
    } else {
      // Handle map of cropName -> score/object directly at root
      const entries = Object.entries(rec).filter(
        ([k, val]) =>
          !["latitude", "longitude", "season", "district", "error", "text"].includes(k) &&
          val !== null &&
          (typeof val === "object" || typeof val === "number")
      );
      items = entries.map(([key, val]) => ({
        item:
          typeof val === "number"
            ? { crop: key, score: val }
            : (val as Record<string, unknown>),
        fallbackName: key,
      }));
    }
  }

  return items
    .map(({ item, fallbackName }) => normalizeCropItem(item, fallbackName))
    .sort((a, b) => b.score - a.score);
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const parsed = CoordinatesSchema.safeParse({
    latitude: searchParams.get("lat"),
    longitude: searchParams.get("lon"),
  });

  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Invalid latitude or longitude",
        details: parsed.error.flatten().fieldErrors,
      },
      { status: 400 }
    );
  }

  const { latitude, longitude } = parsed.data;
  const args = { latitude, longitude };

  const [cropRes, seasonRes, soilRes] = await Promise.all([
    callAgroTool<unknown>("crop_score", args),
    callAgroTool<Record<string, unknown>>("season_tool", args),
    callAgroTool<Record<string, unknown>>("get_soil_by_coordinates", args),
  ]);

  const serverUnavailable =
    cropRes.serverUnavailable &&
    seasonRes.serverUnavailable &&
    soilRes.serverUnavailable;

  const crops = cropRes.ok ? normalizeCropList(cropRes.data) : [];

  const soilOutsideMp =
    !soilRes.serverUnavailable && Boolean(soilRes.error || (soilRes.data && "error" in soilRes.data));

  return NextResponse.json({
    latitude,
    longitude,
    serverUnavailable,
    season: {
      ok: seasonRes.ok,
      cached: seasonRes.cached,
      data: seasonRes.data,
      error: seasonRes.error,
    },
    soil: {
      ok: soilRes.ok && !soilOutsideMp,
      outsideMp: soilOutsideMp,
      cached: soilRes.cached,
      data: soilOutsideMp ? null : soilRes.data,
      error: soilRes.error,
    },
    crops,
    cropError: cropRes.error ?? null,
    rawCropData: crops.length === 0 ? cropRes.data : undefined,
  });
}
