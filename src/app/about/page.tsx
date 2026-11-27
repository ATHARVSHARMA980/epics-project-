import Link from "next/link";
import {
  CheckCircle2,
  Clock,
  Info,
  Sprout,
  ArrowRight,
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

const COMPLETED_MODULES = [
  {
    title: "1. Foundation & Farm Location Dashboard (/)",
    detail:
      "Mobile-first shell with 5-tab bottom navigation, Farmer/Buyer role switcher in localStorage, Leaflet farm pin map + GPS location, District & Season card, Weather card, and colour-coded Drought/Heatwave/Flood risk indicators.",
    href: "/",
  },
  {
    title: "2. Crop Recommendation Engine (/crops)",
    detail:
      "Calls AgroLLaMA crop_score, season_tool, and get_soil_by_coordinates with 30-min rounded-coordinate caching. Displays ranked crops with overall & 5 sub-score bars, Plantable Now badges, graceful outside-MP soil handling, and Gemini's simple English/Hindi top-3 guide.",
    href: "/crops",
  },
  {
    title: "3. Streaming AI Agent Chat (/chat)",
    detail:
      "SSE streaming Gemini tool-use loop (max 8 rounds) exposing dynamically discovered AgroLLaMA MCP tools plus local get_mandi_prices, injected saved farm coordinates, collapsible Tools Used panels, SQLite chat history, and Web Speech API voice input (hi-IN & en-IN).",
    href: "/chat",
  },
  {
    title: "4. Leaf Disease Detection (/scan)",
    detail:
      "Camera capture or photo upload analyzed via Gemini Vision returning strict JSON (crop, disease, confidence, symptoms, organic & chemical treatments, prevention), handling non-plant/unclear photos and displaying an agriculture officer disclaimer.",
    href: "/scan",
  },
  {
    title: "5. MP Produce Marketplace (/market)",
    detail:
      "SQLite + Prisma produce listings seeded with 8 realistic Madhya Pradesh crops, crop filter chips & search, Add Listing form with /public/uploads photo storage and mock mandi price hints, and a Send Enquiry modal saved to Enquiry.",
    href: "/market",
  },
];

const PLANNED_MODULES = [
  {
    title: "Phone OTP Authentication & Farmer Profiles",
    detail:
      "Verified farmer & FPO accounts, saved multi-field land parcels, and buyer verification.",
  },
  {
    title: "Live Agmarknet / e-NAM Mandi Price Integration",
    detail:
      "Replace mock MP mandi reference prices with daily live district mandi arrivals and modal rates.",
  },
  {
    title: "Hindi & Regional Voice Output (TTS)",
    detail:
      "Spoken audio readouts for weather alerts, crop advisories, and leaf scan treatments.",
  },
  {
    title: "Buyer-Farmer Chat & Logistics Coordination",
    detail:
      "Direct enquiry inbox for farmers, order status tracking, and local transport booking.",
  },
  {
    title: "Pan-India Soil & District Coverage",
    detail:
      "Expand high-resolution soil datasets beyond Madhya Pradesh and add satellite NDVI crop health monitoring.",
  },
];

export default function AboutPage() {
  return (
    <div className="space-y-5">
      <Card className="border-primary/20 bg-gradient-to-r from-emerald-50 to-amber-50">
        <CardHeader>
          <div className="flex items-center gap-2">
            <Badge variant="success">Demo v0.1 • Madhya Pradesh First</Badge>
          </div>
          <CardTitle className="mt-1 flex items-center gap-2 text-2xl">
            <Info className="h-6 w-6 text-primary" />
            About KisanSaathi
          </CardTitle>
          <CardDescription className="text-sm text-foreground/80">
            An AI-powered companion helping Indian farmers with hyperlocal
            weather &amp; risk insights, crop selection, leaf disease diagnosis,
            and direct produce listings.
          </CardDescription>
        </CardHeader>
      </Card>

      {/* Completed Modules */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <CheckCircle2 className="h-5 w-5 text-emerald-600" />
            Completed Modules
          </CardTitle>
          <CardDescription>
            Working end-to-end in this demo build
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {COMPLETED_MODULES.map((mod) => (
            <div
              key={mod.title}
              className="flex flex-col justify-between gap-2 rounded-xl border bg-emerald-50/40 p-3.5 sm:flex-row sm:items-center"
            >
              <div className="space-y-1">
                <p className="font-bold text-foreground">{mod.title}</p>
                <p className="text-sm text-muted-foreground">{mod.detail}</p>
              </div>
              <Button asChild variant="outline" size="sm" className="shrink-0">
                <Link href={mod.href}>
                  Open
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
            </div>
          ))}
        </CardContent>
      </Card>

      {/* Planned Modules */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <Clock className="h-5 w-5 text-amber-600" />
            Planned Modules
          </CardTitle>
          <CardDescription>
            Next phase roadmap beyond this one-day demo
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {PLANNED_MODULES.map((mod) => (
            <div
              key={mod.title}
              className="rounded-xl border border-dashed bg-muted/40 p-3.5"
            >
              <p className="font-bold text-foreground">{mod.title}</p>
              <p className="mt-0.5 text-sm text-muted-foreground">
                {mod.detail}
              </p>
            </div>
          ))}
        </CardContent>
      </Card>

      <div className="flex justify-center pt-1">
        <Button asChild variant="outline">
          <Link href="/">
            <Sprout className="h-4 w-4" />
            Back to Farm Dashboard
          </Link>
        </Button>
      </div>
    </div>
  );
}
