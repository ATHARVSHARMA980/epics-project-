"use client";

import { useRef, useState } from "react";
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  FlaskConical,
  Leaf,
  Loader2,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Sprout,
  Upload,
} from "lucide-react";
import { Button } from "./ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "./ui/card";
import { Badge } from "./ui/badge";

interface ScanResult {
  crop: string;
  disease: string;
  confidence: number | string;
  symptoms: string[];
  organicTreatment: string[];
  chemicalTreatment: string[];
  prevention: string[];
}

interface ScanApiResponse {
  isPlantLeaf: boolean;
  unclearReason: string | null;
  result: ScanResult;
}

function ListSection({
  title,
  items,
  icon,
  toneClass = "bg-muted/50",
}: {
  title: string;
  items: string[];
  icon: React.ReactNode;
  toneClass?: string;
}) {
  return (
    <div className={`rounded-xl border p-3.5 ${toneClass}`}>
      <h3 className="flex items-center gap-2 text-sm font-extrabold text-foreground">
        {icon}
        {title}
      </h3>
      {items.length > 0 ? (
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-foreground/90">
          {items.map((item, i) => (
            <li key={`${title}-${i}`}>{item}</li>
          ))}
        </ul>
      ) : (
        <p className="mt-1.5 text-xs text-muted-foreground">
          No specific points reported.
        </p>
      )}
    </div>
  );
}

export function ScanView() {
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const uploadInputRef = useRef<HTMLInputElement | null>(null);

  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [scanResponse, setScanResponse] = useState<ScanApiResponse | null>(
    null
  );

  const handleFileChange = (file: File | undefined) => {
    if (!file) return;
    setErrorMsg(null);
    setScanResponse(null);
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
  };

  const handleReset = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setSelectedFile(null);
    setPreviewUrl(null);
    setScanResponse(null);
    setErrorMsg(null);
  };

  const handleAnalyze = async () => {
    if (!selectedFile || loading) return;
    setLoading(true);
    setErrorMsg(null);
    setScanResponse(null);

    try {
      const formData = new FormData();
      formData.append("image", selectedFile);

      const res = await fetch("/api/scan", {
        method: "POST",
        body: formData,
      });

      const json = (await res.json()) as ScanApiResponse & { error?: string };
      if (!res.ok) {
        setErrorMsg(json.error ?? "Unable to analyze this image.");
        return;
      }

      setScanResponse(json);
    } catch {
      setErrorMsg("Network error while uploading leaf photo.");
    } finally {
      setLoading(false);
    }
  };

  const isHealthy = scanResponse?.result.disease
    .toLowerCase()
    .includes("healthy");

  return (
    <div className="space-y-5">
      {/* Header & Photo Capture Card */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-xl">
            <Camera className="h-6 w-6 text-primary" />
            Leaf Disease Detection
          </CardTitle>
          <CardDescription>
            Take a close-up photo of an affected leaf in good daylight for
            instant guidance.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <input
            ref={cameraInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={(e) => handleFileChange(e.target.files?.[0])}
          />
          <input
            ref={uploadInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            className="hidden"
            onChange={(e) => handleFileChange(e.target.files?.[0])}
          />

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Button
              type="button"
              size="lg"
              onClick={() => cameraInputRef.current?.click()}
              disabled={loading}
              className="w-full"
            >
              <Camera className="h-5 w-5" />
              Take Photo
            </Button>
            <Button
              type="button"
              variant="outline"
              size="lg"
              onClick={() => uploadInputRef.current?.click()}
              disabled={loading}
              className="w-full"
            >
              <Upload className="h-5 w-5" />
              Upload Leaf Photo
            </Button>
          </div>

          {previewUrl && (
            <div className="space-y-3 rounded-2xl border bg-muted/40 p-3">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={previewUrl}
                alt="Selected leaf preview"
                className="mx-auto max-h-72 w-full rounded-xl object-contain bg-black/5"
              />
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  size="lg"
                  onClick={handleAnalyze}
                  disabled={loading}
                  className="flex-1"
                >
                  {loading ? (
                    <>
                      <Loader2 className="h-5 w-5 animate-spin" />
                      Analyzing Leaf...
                    </>
                  ) : (
                    <>
                      <Sparkles className="h-5 w-5" />
                      Check Disease
                    </>
                  )}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="lg"
                  onClick={handleReset}
                  disabled={loading}
                >
                  <RotateCcw className="h-5 w-5" />
                  Clear
                </Button>
              </div>
            </div>
          )}

          {errorMsg && (
            <div className="rounded-xl border border-red-200 bg-red-50 p-3.5 text-sm font-medium text-red-900">
              {errorMsg}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Not a Plant / Unclear Photo State */}
      {scanResponse && !scanResponse.isPlantLeaf && (
        <Card className="border-amber-300 bg-amber-50">
          <CardContent className="flex items-start gap-3 p-4">
            <AlertTriangle className="mt-0.5 h-6 w-6 shrink-0 text-amber-700" />
            <div className="space-y-1.5">
              <p className="text-base font-extrabold text-amber-950">
                Not a clear plant leaf photo
              </p>
              <p className="text-sm text-amber-900">
                {scanResponse.unclearReason ??
                  "We could not clearly see a crop leaf in this photo."}
              </p>
              <p className="text-xs font-semibold text-amber-800">
                Tip: Hold the camera close to one leaf in bright natural light
                and avoid blurry shots.
              </p>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Clean Diagnosis Result Card */}
      {scanResponse && scanResponse.isPlantLeaf && (
        <Card className="border-primary/30">
          <CardHeader>
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="secondary" className="text-sm">
                    <Sprout className="mr-1.5 h-4 w-4 text-primary" />
                    Crop: {scanResponse.result.crop}
                  </Badge>
                  <Badge variant={isHealthy ? "success" : "warning"}>
                    Confidence:{" "}
                    {typeof scanResponse.result.confidence === "number"
                      ? `${scanResponse.result.confidence}%`
                      : scanResponse.result.confidence}
                  </Badge>
                </div>
                <CardTitle className="mt-2.5 flex items-center gap-2 text-xl">
                  {isHealthy ? (
                    <CheckCircle2 className="h-6 w-6 text-emerald-600" />
                  ) : (
                    <ShieldAlert className="h-6 w-6 text-amber-600" />
                  )}
                  {scanResponse.result.disease}
                </CardTitle>
              </div>
            </div>
          </CardHeader>

          <CardContent className="space-y-3">
            <ListSection
              title="Symptoms"
              items={scanResponse.result.symptoms}
              icon={<Leaf className="h-4 w-4 text-primary" />}
            />
            <ListSection
              title="Organic Treatment"
              items={scanResponse.result.organicTreatment}
              icon={<Sprout className="h-4 w-4 text-emerald-700" />}
              toneClass="border-emerald-200 bg-emerald-50/70"
            />
            <ListSection
              title="Chemical Treatment"
              items={scanResponse.result.chemicalTreatment}
              icon={<FlaskConical className="h-4 w-4 text-amber-700" />}
              toneClass="border-amber-200 bg-amber-50/70"
            />
            <ListSection
              title="Prevention"
              items={scanResponse.result.prevention}
              icon={<CheckCircle2 className="h-4 w-4 text-sky-700" />}
              toneClass="border-sky-200 bg-sky-50/70"
            />

            {/* Mandatory Disclaimer */}
            <div className="flex items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50 p-3.5 text-sm text-amber-950">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
              <p>
                <strong>Disclaimer:</strong> This AI scan gives preliminary
                guidance only. Please consult a local agriculture officer
                (Krishi Vigyan Kendra / Gram Sevak) for serious cases or before
                applying chemical sprays.
              </p>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
