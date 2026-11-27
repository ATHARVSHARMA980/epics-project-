"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  Calendar,
  CheckCircle2,
  CloudRain,
  Languages,
  Layers,
  MapPin,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Sprout,
  Thermometer,
  WifiOff,
} from "lucide-react";
import { useAppContext, type FarmLocation } from "./app-context";
import { Button } from "./ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "./ui/card";
import { Badge } from "./ui/badge";
import { Skeleton } from "./ui/skeleton";

interface CropSubScores {
  rainfall: number | null;
  temperature: number | null;
  soil: number | null;
  season: number | null;
  riskMatch: number | null;
}

interface NormalizedCrop {
  name: string;
  score: number;
  plantableNow: boolean;
  subScores: CropSubScores;
  notes?: string;
}

interface CropsApiResponse {
  latitude: number;
  longitude: number;
  serverUnavailable: boolean;
  season: {
    ok: boolean;
    cached: boolean;
    data: Record<string, unknown> | null;
    error?: string;
  };
  soil: {
    ok: boolean;
    outsideMp: boolean;
    cached: boolean;
    data: Record<string, unknown> | null;
    error?: string;
  };
  crops: NormalizedCrop[];
  cropError: string | null;
}

type Lang = "en" | "hi";

function pickField(
  obj: Record<string, unknown> | null | undefined,
  keys: string[]
): string | null {
  if (!obj) return null;
  for (const key of keys) {
    const val = obj[key];
    if (typeof val === "string" && val.trim()) return val.trim();
    if (typeof val === "number") return String(val);
  }
  return null;
}

function barColor(score: number): string {
  if (score >= 75) return "bg-emerald-600";
  if (score >= 50) return "bg-amber-500";
  return "bg-red-500";
}

function SubScoreRow({
  label,
  value,
  icon,
}: {
  label: string;
  value: number | null;
  icon: React.ReactNode;
}) {
  const display = value !== null ? `${value}%` : "N/A";
  const width = value !== null ? `${Math.max(4, value)}%` : "0%";

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-xs font-semibold">
        <span className="flex items-center gap-1.5 text-muted-foreground">
          {icon}
          {label}
        </span>
        <span className="text-foreground">{display}</span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
        {value !== null && (
          <div
            className={`h-full rounded-full transition-all ${barColor(value)}`}
            style={{ width }}
          />
        )}
      </div>
    </div>
  );
}

export function CropsView() {
  const { location, hydrated } = useAppContext();
  const [data, setData] = useState<CropsApiResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [fetchError, setFetchError] = useState<string | null>(null);

  const [language, setLanguage] = useState<Lang>("en");
  const [explanations, setExplanations] = useState<Partial<Record<Lang, string>>>({});
  const [explainLoading, setExplainLoading] = useState(false);
  const [explainNotice, setExplainNotice] = useState<string | null>(null);

  const loadCrops = useCallback(async (loc: FarmLocation) => {
    setLoading(true);
    setFetchError(null);
    setExplanations({});
    setExplainNotice(null);
    try {
      const res = await fetch(
        `/api/crops?lat=${loc.latitude}&lon=${loc.longitude}`
      );
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const json = (await res.json()) as CropsApiResponse;
      setData(json);
    } catch {
      setFetchError("Unable to load crop recommendations right now.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    loadCrops(location);
  }, [hydrated, location, loadCrops]);

  const fetchExplanation = useCallback(
    async (targetLang: Lang, cropsData: CropsApiResponse) => {
      const top3 = cropsData.crops.slice(0, 3);
      if (top3.length === 0) return;

      setExplainLoading(true);
      setExplainNotice(null);
      try {
        const res = await fetch("/api/crops/explain", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            language: targetLang,
            latitude: cropsData.latitude,
            longitude: cropsData.longitude,
            season: cropsData.season.data,
            soil: cropsData.soil.data,
            topCrops: top3,
          }),
        });
        const json = (await res.json()) as {
          ok?: boolean;
          explanation?: string | null;
          message?: string;
        };
        if (json.ok && json.explanation) {
          setExplanations((prev) => ({
            ...prev,
            [targetLang]: json.explanation as string,
          }));
        } else {
          setExplainNotice(
            json.message ?? "AI explanation is currently unavailable."
          );
        }
      } catch {
        setExplainNotice("Could not reach Gemini explanation service.");
      } finally {
        setExplainLoading(false);
      }
    },
    []
  );

  useEffect(() => {
    if (!data || data.crops.length === 0) return;
    if (explanations[language]) return;
    fetchExplanation(language, data);
  }, [data, language, explanations, fetchExplanation]);

  const seasonName = pickField(data?.season.data, [
    "season",
    "current_season",
    "cropping_season",
    "crop_season",
  ]);
  const districtName =
    pickField(data?.season.data, [
      "district",
      "district_name",
      "location",
      "city",
    ]) ?? pickField(data?.soil.data, ["district", "district_name"]);
  const soilType = pickField(data?.soil.data, [
    "dominant_soil",
    "soil_type",
    "type",
    "soil",
    "texture",
    "soil_name",
    "name",
    "classification",
  ]);
  const soilPh = pickField(data?.soil.data, ["ph", "soil_ph", "pH"]);

  const isMcpDown = Boolean(data?.serverUnavailable || fetchError);
  const currentExplanation = explanations[language];

  return (
    <div className="space-y-5">
      {/* Page Header & Saved Pin Info */}
      <Card>
        <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="flex items-center gap-2 text-xl font-extrabold text-foreground sm:text-2xl">
              <Sprout className="h-6 w-6 text-primary" />
              Best Crops for Your Farm
            </h1>
            <p className="mt-1 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
              <span className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-foreground">
                <MapPin className="h-3.5 w-3.5 text-primary" />
                {location.latitude.toFixed(4)}, {location.longitude.toFixed(4)}
              </span>
              <Link
                href="/"
                className="font-semibold text-primary underline underline-offset-2"
              >
                Change pin on map
              </Link>
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => loadCrops(location)}
            disabled={loading}
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
        </CardContent>
      </Card>

      {/* Season & Soil Badges */}
      {data && !isMcpDown && (
        <div className="flex flex-wrap items-center gap-2">
          {districtName && (
            <Badge variant="outline" className="bg-card px-3 py-1.5 text-sm">
              <MapPin className="mr-1.5 h-4 w-4 text-primary" />
              {districtName}
            </Badge>
          )}
          <Badge variant="success" className="px-3 py-1.5 text-sm">
            <Calendar className="mr-1.5 h-4 w-4" />
            Season: {seasonName ?? "Unavailable"}
          </Badge>
          {data.soil.outsideMp ? (
            <Badge variant="warning" className="px-3 py-1.5 text-sm">
              <Layers className="mr-1.5 h-4 w-4" />
              Soil: MP-only (outside MP)
            </Badge>
          ) : (
            <Badge variant="secondary" className="px-3 py-1.5 text-sm">
              <Layers className="mr-1.5 h-4 w-4 text-amber-700" />
              Soil: {soilType ?? "Detected"}
              {soilPh ? ` (pH ${soilPh})` : ""}
            </Badge>
          )}
        </div>
      )}

      {/* MCP Server Down Banner */}
      {isMcpDown && (
        <Card className="border-amber-300 bg-amber-50">
          <CardContent className="flex items-start gap-3 p-4">
            <WifiOff className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
            <div>
              <p className="font-bold text-amber-950">
                Live AgroLLaMA data unavailable
              </p>
              <p className="text-sm text-amber-900">
                {fetchError ??
                  "The AgroLLaMA MCP server is offline. Start it and tap Refresh to view live crop scores."}
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Graceful Outside-MP Soil Error Card */}
      {data?.soil.outsideMp && (
        <Card className="border-amber-300 bg-amber-50/80">
          <CardContent className="flex items-start gap-3 p-4">
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
            <div>
              <p className="font-bold text-amber-950">
                Soil map covers Madhya Pradesh only
              </p>
              <p className="text-sm text-amber-900">
                {data.soil.error ??
                  "This pin is outside Madhya Pradesh, so detailed soil data is unavailable. Weather and seasonal crop scores are still shown below."}
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Claude Top 3 Explanation Card + Language Toggle */}
      {data && data.crops.length > 0 && (
        <Card className="border-primary/25 bg-gradient-to-br from-emerald-50/80 to-card">
          <CardHeader>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <Sparkles className="h-5 w-5 text-primary" />
                  Simple AI Guide for Top 3 Crops
                </CardTitle>
                <CardDescription>
                  Easy summary powered by Gemini in English or Hindi
                </CardDescription>
              </div>
              <div
                className="flex items-center rounded-xl border bg-muted p-1"
                role="group"
                aria-label="Explanation language"
              >
                <button
                  type="button"
                  onClick={() => setLanguage("en")}
                  className={`flex min-h-[40px] items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-sm font-bold transition-colors ${
                    language === "en"
                      ? "bg-primary text-primary-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <Languages className="h-4 w-4" />
                  English
                </button>
                <button
                  type="button"
                  onClick={() => setLanguage("hi")}
                  className={`flex min-h-[40px] items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-sm font-bold transition-colors ${
                    language === "hi"
                      ? "bg-primary text-primary-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground"
                  }`}
                >
                  हिंदी
                </button>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {explainLoading && !currentExplanation ? (
              <div className="space-y-2 rounded-xl bg-white/80 p-4">
                <Skeleton className="h-4 w-5/6" />
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-4/5" />
              </div>
            ) : currentExplanation ? (
              <div className="whitespace-pre-line rounded-xl bg-white/90 p-4 text-sm leading-relaxed text-foreground shadow-sm">
                {currentExplanation}
              </div>
            ) : (
              <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
                {explainNotice ?? "AI explanation unavailable."}
              </p>
            )}
          </CardContent>
        </Card>
      )}

      {/* Ranked Crop List with Score Bars & Sub-scores */}
      <div className="space-y-4">
        <h2 className="text-lg font-extrabold text-foreground">
          Ranked Crop Suitability
        </h2>

        {loading && !data ? (
          <div className="space-y-4">
            {[1, 2, 3].map((idx) => (
              <Card key={idx}>
                <CardHeader>
                  <Skeleton className="h-6 w-48" />
                </CardHeader>
                <CardContent className="space-y-3">
                  <Skeleton className="h-3 w-full" />
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <Skeleton className="h-8 w-full" />
                    <Skeleton className="h-8 w-full" />
                    <Skeleton className="h-8 w-full" />
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        ) : data && data.crops.length > 0 ? (
          data.crops.map((crop, index) => (
            <Card key={`${crop.name}-${index}`}>
              <CardHeader className="pb-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary/10 text-sm font-extrabold text-primary">
                      #{index + 1}
                    </span>
                    <CardTitle className="text-lg">{crop.name}</CardTitle>
                  </div>
                  <div className="flex items-center gap-2">
                    {crop.plantableNow ? (
                      <Badge variant="success">
                        <CheckCircle2 className="mr-1 h-3.5 w-3.5" />
                        Plantable Now
                      </Badge>
                    ) : (
                      <Badge variant="secondary">Wait / Off-season</Badge>
                    )}
                    <Badge variant="outline" className="font-bold">
                      {crop.score}/100
                    </Badge>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* Overall score bar */}
                <div className="h-3 w-full overflow-hidden rounded-full bg-muted">
                  <div
                    className={`h-full rounded-full transition-all ${barColor(crop.score)}`}
                    style={{ width: `${Math.max(4, crop.score)}%` }}
                  />
                </div>

                {/* 5 Sub-scores */}
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  <SubScoreRow
                    label="Rainfall"
                    value={crop.subScores.rainfall}
                    icon={<CloudRain className="h-3.5 w-3.5 text-sky-600" />}
                  />
                  <SubScoreRow
                    label="Temperature"
                    value={crop.subScores.temperature}
                    icon={
                      <Thermometer className="h-3.5 w-3.5 text-orange-600" />
                    }
                  />
                  <SubScoreRow
                    label="Soil"
                    value={crop.subScores.soil}
                    icon={<Layers className="h-3.5 w-3.5 text-amber-700" />}
                  />
                  <SubScoreRow
                    label="Season"
                    value={crop.subScores.season}
                    icon={<Calendar className="h-3.5 w-3.5 text-emerald-700" />}
                  />
                  <SubScoreRow
                    label="Risk Match"
                    value={crop.subScores.riskMatch}
                    icon={<ShieldCheck className="h-3.5 w-3.5 text-teal-700" />}
                  />
                </div>

                {crop.notes && (
                  <p className="text-xs text-muted-foreground">{crop.notes}</p>
                )}
              </CardContent>
            </Card>
          ))
        ) : !isMcpDown ? (
          <Card>
            <CardContent className="p-6 text-sm text-muted-foreground">
              {data?.cropError ?? "No crop score data returned for this pin."}
            </CardContent>
          </Card>
        ) : null}
      </div>
    </div>
  );
}
