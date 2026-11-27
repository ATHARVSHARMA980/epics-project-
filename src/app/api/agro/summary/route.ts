import { NextResponse } from "next/server";
import { z } from "zod";
import { callAgroTool } from "@/lib/mcp-client";

const CoordinatesSchema = z.object({
  latitude: z.coerce.number().min(-90).max(90),
  longitude: z.coerce.number().min(-180).max(180),
});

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

  const [seasonRes, weatherRes, riskRes, soilRes] = await Promise.all([
    callAgroTool<Record<string, unknown>>("season_tool", args),
    callAgroTool<Record<string, unknown>>("weather_tool", args),
    callAgroTool<Record<string, unknown>>("risk_tool", args),
    callAgroTool<Record<string, unknown>>("get_soil_by_coordinates", args),
  ]);

  const serverUnavailable =
    seasonRes.serverUnavailable &&
    weatherRes.serverUnavailable &&
    riskRes.serverUnavailable;

  const districtFromSoil =
    soilRes.ok &&
    soilRes.data &&
    typeof soilRes.data.district === "string"
      ? soilRes.data.district
      : null;

  return NextResponse.json({
    latitude,
    longitude,
    district: districtFromSoil,
    serverUnavailable,
    season: {
      ok: seasonRes.ok,
      cached: seasonRes.cached,
      serverUnavailable: seasonRes.serverUnavailable,
      data: seasonRes.data,
      error: seasonRes.error,
    },
    weather: {
      ok: weatherRes.ok,
      cached: weatherRes.cached,
      serverUnavailable: weatherRes.serverUnavailable,
      data: weatherRes.data,
      error: weatherRes.error,
    },
    risk: {
      ok: riskRes.ok,
      cached: riskRes.cached,
      serverUnavailable: riskRes.serverUnavailable,
      data: riskRes.data,
      error: riskRes.error,
    },
  });
}
