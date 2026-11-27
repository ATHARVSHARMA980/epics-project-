"use client";

import { useCallback, useEffect, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import {
  AlertTriangle,
  Calendar,
  CloudSun,
  Compass,
  Droplets,
  Flame,
  LocateFixed,
  MapPin,
  MessageCircle,
  RefreshCw,
  ShieldAlert,
  Sprout,
  Store,
  Thermometer,
  Waves,
  WifiOff,
  Wind,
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

const FarmMap = dynamic(() => import("./farm-map"), {
  ssr: false,
  loading: () => <Skeleton className="h-[280px] w-full rounded-2xl sm:h-[320px]" />,
});

interface ToolSlice {
  ok: boolean;
  cached: boolean;
  serverUnavailable: boolean;
  data: Record<string, unknown> | null;
  error?: string;
}

interface AgroSummaryResponse {
  latitude: number;
  longitude: number;
  district?: string | null;
  serverUnavailable: boolean;
  season: ToolSlice;
  weather: ToolSlice;
  risk: ToolSlice;
}

const MP_PRESETS: Array<{ name: string; loc: FarmLocation }> = [
  { name: "Bhopal", loc: { latitude: 23.2599, longitude: 77.4126 } },
  { name: "Sehore", loc: { latitude: 23.2032, longitude: 77.0844 } },
  { name: "Indore", loc: { latitude: 22.7196, longitude: 75.8577 } },
  { name: "Jabalpur", loc: { latitude: 23.1815, longitude: 79.9864 } },
];

function pickString(
  obj: Record<string, unknown> | null | undefined,
  keys: string[]
): string | null {
  if (!obj) return null;
  for (const k of keys) {
    const val = obj[k];
    if (typeof val === "string" && val.trim()) return val.trim();
    if (typeof val === "number") return String(val);
  }
  return null;
}

function pickNestedValue(
  obj: Record<string, unknown> | null | undefined,
  keys: string[]
): unknown {
  if (!obj) return undefined;
  for (const k of keys) {
    if (obj[k] !== undefined && obj[k] !== null) return obj[k];
  }
  return undefined;
}

function normalizeRiskLevel(val: unknown): {
  label: string;
  tone: "success" | "warning" | "danger" | "secondary";
} {
  if (val && typeof val === "object") {
    const rec = val as Record<string, unknown>;
    const inner = rec.level ?? rec.risk ?? rec.severity ?? rec.status;
    if (inner !== undefined) return normalizeRiskLevel(inner);
  }
  const raw = typeof val === "string" ? val : typeof val === "number" ? String(val) : "";
  const lower = raw.toLowerCase();
  if (!raw) return { label: "Unknown", tone: "secondary" };
  if (
    lower.includes("high") ||
    lower.includes("severe") ||
    lower.includes("critical") ||
    lower.includes("red")
  ) {
    return { label: raw, tone: "danger" };
  }
  if (
    lower.includes("mod") ||
    lower.includes("med") ||
    lower.includes("amber") ||
    lower.includes("yellow")
  ) {
    return { label: raw, tone: "warning" };
  }
  if (
    lower.includes("low") ||
    lower.includes("min") ||
    lower.includes("safe") ||
    lower.includes("none") ||
    lower.includes("normal")
  ) {
    return { label: raw, tone: "success" };
  }
  return { label: raw, tone: "secondary" };
}

export function HomeDashboard() {
  const { role, location, setLocation, hydrated } = useAppContext();
  const [summary, setSummary] = useState<AgroSummaryResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [geoMessage, setGeoMessage] = useState<string | null>(null);
  const [fetchError, setFetchError] = useState<string | null>(null);

  const loadSummary = useCallback(async (loc: FarmLocation) => {
    setLoading(true);
    setFetchError(null);
    try {
      const res = await fetch(
        `/api/agro/summary?lat=${loc.latitude}&lon=${loc.longitude}`
      );
      if (!res.ok) {
        throw new Error(`Status ${res.status}`);
      }
      const data = (await res.json()) as AgroSummaryResponse;
      setSummary(data);
    } catch {
      setFetchError("Could not reach KisanSaathi weather/risk service.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    loadSummary(location);
  }, [hydrated, location, loadSummary]);

  const handleUseMyLocation = () => {
    setGeoMessage(null);
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setGeoMessage("GPS is not supported in this browser. Tap the map instead.");
      return;
    }
    setGeoMessage("Finding your location...");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setGeoMessage(null);
        setLocation({
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
        });
      },
      () => {
        setGeoMessage(
          "Could not get GPS permission. Tap anywhere on the map to set your farm pin."
        );
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const seasonData = summary?.season.data ?? null;
  const weatherData = summary?.weather.data ?? null;
  const riskData = summary?.risk.data ?? null;

  const districtName =
    pickString(seasonData, [
      "district",
      "district_name",
      "location",
      "city",
      "area",
    ]) ?? summary?.district ?? null;
  const stateName = pickString(seasonData, ["state", "state_name"]);
  const activeSeason = pickString(seasonData, [
    "season",
    "current_season",
    "cropping_season",
    "crop_season",
  ]);

  const rawTemp = pickString(weatherData, [
    "avg_temp_c",
    "temperature",
    "temp",
    "temp_c",
    "temperature_c",
    "current_temp",
  ]);
  const tempVal = rawTemp
    ? rawTemp.includes("°") || rawTemp.toLowerCase().includes("c")
      ? rawTemp
      : `${rawTemp} °C`
    : null;
  const rawHumidity = pickString(weatherData, [
    "avg_humidity_percent",
    "humidity",
    "relative_humidity",
    "humidity_pct",
  ]);
  const humidityVal = rawHumidity
    ? rawHumidity.includes("%")
      ? rawHumidity
      : `${rawHumidity}%`
    : null;
  const windVal = pickString(weatherData, [
    "wind_speed",
    "wind",
    "wind_kph",
    "wind_kmh",
  ]);
  const rawRain = pickString(weatherData, [
    "total_rainfall_mm",
    "rainfall_past_7d_mm",
    "rainfall",
    "rain",
    "precipitation",
    "rain_mm",
  ]);
  const rainfallVal = rawRain
    ? rawRain.toLowerCase().includes("mm")
      ? rawRain
      : `${rawRain} mm`
    : null;
  const conditionVal = pickString(weatherData, [
    "condition",
    "weather",
    "summary",
    "description",
  ]);

  const droughtRisk = normalizeRiskLevel(
    pickNestedValue(riskData, [
      "drought_severity",
      "drought",
      "drought_risk",
      "drought_level",
    ])
  );
  const heatwaveRisk = normalizeRiskLevel(
    pickNestedValue(riskData, [
      "heatwave_severity",
      "heatwave",
      "heat_wave",
      "heatwave_risk",
      "heat_risk",
    ])
  );
  const floodRisk = normalizeRiskLevel(
    pickNestedValue(riskData, [
      "flood_severity",
      "flood",
      "flood_risk",
      "flood_level",
    ])
  );

  const isMcpDown = Boolean(summary?.serverUnavailable || fetchError);

  return (
    <div className="space-y-5">
      {/* Role banner */}
      <Card className="border-primary/20 bg-gradient-to-r from-emerald-50 to-amber-50">
        <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <Badge variant={role === "farmer" ? "success" : "warning"}>
                {role === "farmer" ? "Farmer Mode" : "Buyer Mode"}
              </Badge>
              {districtName && (
                <Badge variant="outline" className="bg-white/80">
                  <MapPin className="mr-1 h-3 w-3 text-primary" />
                  {districtName}
                  {stateName ? `, ${stateName}` : ""}
                </Badge>
              )}
            </div>
            <h1 className="mt-2 text-xl font-extrabold text-foreground sm:text-2xl">
              {role === "farmer"
                ? "Namaste Kisan! Check your farm conditions."
                : "Welcome Buyer! Check local harvest & MP listings."}
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {role === "farmer"
                ? "Drop a pin on your field to see season, weather, and crop risks."
                : "Set a district pin to view local climate or jump straight to the Marketplace."}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {role === "farmer" ? (
              <>
                <Button asChild size="sm">
                  <Link href="/crops">
                    <Sprout className="h-4 w-4" />
                    Crop Advice
                  </Link>
                </Button>
                <Button asChild variant="outline" size="sm">
                  <Link href="/chat">
                    <MessageCircle className="h-4 w-4" />
                    Ask AI
                  </Link>
                </Button>
              </>
            ) : (
              <Button asChild size="sm">
                <Link href="/market">
                  <Store className="h-4 w-4" />
                  Browse Market
                </Link>
              </Button>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Farm Pin Map */}
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Compass className="h-5 w-5 text-primary" />
                Your Farm Location
              </CardTitle>
              <CardDescription>
                Tap the map or drag the green pin. Saved automatically.
              </CardDescription>
            </div>
            <Badge variant="secondary" className="font-mono text-xs">
              {location.latitude.toFixed(4)}, {location.longitude.toFixed(4)}
            </Badge>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              onClick={handleUseMyLocation}
              className="flex-1 sm:flex-none"
            >
              <LocateFixed className="h-5 w-5" />
              Use My Location
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => loadSummary(location)}
              disabled={loading}
            >
              <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
              Refresh
            </Button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="mr-1 text-xs font-semibold text-muted-foreground">
              Quick MP pins:
            </span>
            {MP_PRESETS.map((preset) => (
              <button
                key={preset.name}
                type="button"
                onClick={() => setLocation(preset.loc)}
                className="rounded-full border bg-muted/60 px-3 py-1 text-xs font-semibold text-foreground transition-colors hover:bg-primary/10 hover:text-primary"
              >
                {preset.name}
              </button>
            ))}
          </div>

          {geoMessage && (
            <p className="rounded-xl bg-amber-50 px-3 py-2 text-sm font-medium text-amber-900">
              {geoMessage}
            </p>
          )}

          <FarmMap location={location} onChange={setLocation} />
        </CardContent>
      </Card>

      {/* Live MCP Data Status Banner */}
      {isMcpDown && (
        <Card className="border-amber-300 bg-amber-50">
          <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <WifiOff className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
              <div>
                <p className="font-bold text-amber-950">
                  Live AgroLLaMA data unavailable
                </p>
                <p className="text-sm text-amber-900">
                  {fetchError ??
                    "Could not connect to the AgroLLaMA MCP server. Your farm pin is still saved, and the rest of KisanSaathi continues to work."}
                </p>
              </div>
            </div>
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => loadSummary(location)}
              disabled={loading}
              className="shrink-0 bg-white"
            >
              <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
              Retry
            </Button>
          </CardContent>
        </Card>
      )}

      {/* District & Season Card */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Calendar className="h-5 w-5 text-primary" />
            District &amp; Cropping Season
          </CardTitle>
        </CardHeader>
        <CardContent>
          {loading && !summary ? (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Skeleton className="h-20 w-full" />
              <Skeleton className="h-20 w-full" />
            </div>
          ) : summary?.season.ok && seasonData ? (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="rounded-xl bg-muted/60 p-3">
                <span className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  District
                </span>
                <p className="mt-1 text-xl font-bold text-foreground">
                  {districtName ?? "Detected Location"}
                  {stateName ? `, ${stateName}` : ""}
                </p>
              </div>
              <div className="rounded-xl bg-emerald-50 p-3">
                <span className="text-xs font-semibold uppercase tracking-wide text-emerald-800">
                  Current Season
                </span>
                <p className="mt-1 text-xl font-bold text-emerald-950">
                  {activeSeason ?? "Check details below"}
                </p>
              </div>
              {!districtName && !activeSeason && (
                <pre className="col-span-full overflow-x-auto rounded-xl bg-muted p-3 text-xs">
                  {JSON.stringify(seasonData, null, 2)}
                </pre>
              )}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">
              {summary?.season.error ?? "Season data unavailable for this pin."}
            </p>
          )}
        </CardContent>
      </Card>

      {/* Weather & Risk Summary Cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {/* Weather Card */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <CloudSun className="h-5 w-5 text-amber-600" />
              Weather Summary
            </CardTitle>
            <CardDescription>Current local conditions</CardDescription>
          </CardHeader>
          <CardContent>
            {loading && !summary ? (
              <div className="grid grid-cols-2 gap-2.5">
                <Skeleton className="h-20 w-full" />
                <Skeleton className="h-20 w-full" />
                <Skeleton className="h-20 w-full" />
                <Skeleton className="h-20 w-full" />
              </div>
            ) : summary?.weather.ok && weatherData ? (
              <div className="space-y-3">
                {conditionVal && (
                  <p className="text-base font-semibold text-foreground">
                    {conditionVal}
                  </p>
                )}
                <div className="grid grid-cols-2 gap-2.5">
                  <div className="rounded-xl bg-muted/60 p-3">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                      <Thermometer className="h-4 w-4 text-orange-600" />
                      Temp
                    </div>
                    <p className="mt-1 text-lg font-bold">
                      {tempVal ? `${tempVal}` : "—"}
                    </p>
                  </div>
                  <div className="rounded-xl bg-muted/60 p-3">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                      <Droplets className="h-4 w-4 text-sky-600" />
                      Humidity
                    </div>
                    <p className="mt-1 text-lg font-bold">
                      {humidityVal ? `${humidityVal}` : "—"}
                    </p>
                  </div>
                  <div className="rounded-xl bg-muted/60 p-3">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                      <CloudSun className="h-4 w-4 text-blue-600" />
                      Rainfall
                    </div>
                    <p className="mt-1 text-lg font-bold">
                      {rainfallVal ? `${rainfallVal}` : "—"}
                    </p>
                  </div>
                  <div className="rounded-xl bg-muted/60 p-3">
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
                      <Wind className="h-4 w-4 text-teal-600" />
                      Wind
                    </div>
                    <p className="mt-1 text-lg font-bold">
                      {windVal ? `${windVal}` : "—"}
                    </p>
                  </div>
                </div>
                {!tempVal && !humidityVal && !rainfallVal && !conditionVal && (
                  <pre className="overflow-x-auto rounded-xl bg-muted p-3 text-xs">
                    {JSON.stringify(weatherData, null, 2)}
                  </pre>
                )}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">
                {summary?.weather.error ?? "Weather data unavailable."}
              </p>
            )}
          </CardContent>
        </Card>

        {/* Risk Card */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <ShieldAlert className="h-5 w-5 text-red-600" />
              Climate Risk Levels
            </CardTitle>
            <CardDescription>
              Drought, heatwave, and flood alerts
            </CardDescription>
          </CardHeader>
          <CardContent>
            {loading && !summary ? (
              <div className="space-y-3">
                <Skeleton className="h-12 w-full" />
                <Skeleton className="h-12 w-full" />
                <Skeleton className="h-12 w-full" />
              </div>
            ) : summary?.risk.ok && riskData ? (
              <div className="space-y-3">
                <div className="flex items-center justify-between rounded-xl border p-3">
                  <div className="flex items-center gap-2.5">
                    <AlertTriangle className="h-5 w-5 text-amber-600" />
                    <span className="font-semibold">Drought Risk</span>
                  </div>
                  <Badge variant={droughtRisk.tone}>{droughtRisk.label}</Badge>
                </div>

                <div className="flex items-center justify-between rounded-xl border p-3">
                  <div className="flex items-center gap-2.5">
                    <Flame className="h-5 w-5 text-orange-600" />
                    <span className="font-semibold">Heatwave Risk</span>
                  </div>
                  <Badge variant={heatwaveRisk.tone}>
                    {heatwaveRisk.label}
                  </Badge>
                </div>

                <div className="flex items-center justify-between rounded-xl border p-3">
                  <div className="flex items-center gap-2.5">
                    <Waves className="h-5 w-5 text-sky-600" />
                    <span className="font-semibold">Flood Risk</span>
                  </div>
                  <Badge variant={floodRisk.tone}>{floodRisk.label}</Badge>
                </div>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">
                {summary?.risk.error ?? "Risk data unavailable."}
              </p>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
