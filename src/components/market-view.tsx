"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  IndianRupee,
  Loader2,
  MapPin,
  MessageSquarePlus,
  Package,
  Plus,
  RefreshCw,
  Search,
  Store,
  Tag,
  Upload,
  User,
  X,
} from "lucide-react";
import { useAppContext } from "./app-context";
import { getMandiPrices } from "@/lib/mandi-prices";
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

interface ProductItem {
  id: string;
  sellerName: string;
  crop: string;
  quantity: number;
  unit: string;
  pricePerUnit: number;
  description: string;
  imageUrl: string;
  location: string;
  createdAt: string;
  _count?: {
    enquiries: number;
  };
}

const CROP_FILTER_CHIPS = [
  "All",
  "Wheat",
  "Soybean",
  "Chana",
  "Toor",
  "Onion",
  "Coriander",
  "Paddy",
  "Garlic",
];

export function MarketView() {
  const { role } = useAppContext();

  const [products, setProducts] = useState<ProductItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCrop, setSelectedCrop] = useState("All");
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  // Add listing drawer/panel
  const [showAddForm, setShowAddForm] = useState(false);
  const [sellerName, setSellerName] = useState("");
  const [cropName, setCropName] = useState("");
  const [quantity, setQuantity] = useState("");
  const [unit, setUnit] = useState<"quintal" | "kg" | "ton" | "bag">("quintal");
  const [pricePerUnit, setPricePerUnit] = useState("");
  const [locationText, setLocationText] = useState("");
  const [description, setDescription] = useState("");
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [submittingProduct, setSubmittingProduct] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);

  // Send enquiry modal
  const [enquiryTarget, setEnquiryTarget] = useState<ProductItem | null>(null);
  const [buyerName, setBuyerName] = useState("");
  const [enquiryMessage, setEnquiryMessage] = useState("");
  const [submittingEnquiry, setSubmittingEnquiry] = useState(false);
  const [enquiryError, setEnquiryError] = useState<string | null>(null);

  const loadProducts = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const params = new URLSearchParams();
      if (selectedCrop && selectedCrop !== "All") {
        params.set("crop", selectedCrop);
      }
      if (searchQuery.trim()) {
        params.set("q", searchQuery.trim());
      }
      const res = await fetch(`/api/products?${params.toString()}`);
      if (!res.ok) throw new Error("Failed to fetch listings");
      const json = (await res.json()) as { products: ProductItem[] };
      setProducts(json.products ?? []);
    } catch {
      setProducts([]);
      setLoadError("Could not load marketplace listings. Please retry.");
    } finally {
      setLoading(false);
    }
  }, [selectedCrop, searchQuery]);

  useEffect(() => {
    loadProducts();
  }, [loadProducts]);

  // Mock mandi price hint for the Add Listing form
  const mandiHint = useMemo(() => {
    if (!cropName.trim()) return null;
    const res = getMandiPrices(cropName);
    return res.found ? res.matches[0] : null;
  }, [cropName]);

  const handleCreateListing = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingProduct) return;
    setAddError(null);
    setSubmittingProduct(true);

    try {
      const fd = new FormData();
      fd.append("sellerName", sellerName);
      fd.append("crop", cropName);
      fd.append("quantity", quantity);
      fd.append("unit", unit);
      fd.append("pricePerUnit", pricePerUnit);
      fd.append("location", locationText);
      fd.append("description", description);
      if (imageFile) {
        fd.append("image", imageFile);
      }

      const res = await fetch("/api/products", {
        method: "POST",
        body: fd,
      });

      const json = (await res.json()) as {
        product?: ProductItem;
        error?: string;
      };
      if (!res.ok) {
        setAddError(json.error ?? "Could not save listing.");
        return;
      }

      setSellerName("");
      setCropName("");
      setQuantity("");
      setUnit("quintal");
      setPricePerUnit("");
      setLocationText("");
      setDescription("");
      setImageFile(null);
      setShowAddForm(false);
      setStatusMessage("Your produce listing is now live in the Marketplace!");
      await loadProducts();
    } catch {
      setAddError("Network error while creating listing.");
    } finally {
      setSubmittingProduct(false);
    }
  };

  const handleSendEnquiry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!enquiryTarget || submittingEnquiry) return;
    setEnquiryError(null);
    setSubmittingEnquiry(true);

    try {
      const res = await fetch("/api/enquiries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId: enquiryTarget.id,
          buyerName,
          message: enquiryMessage,
        }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) {
        setEnquiryError(json.error ?? "Failed to send enquiry.");
        return;
      }

      const targetCrop = enquiryTarget.crop;
      setEnquiryTarget(null);
      setBuyerName("");
      setEnquiryMessage("");
      setStatusMessage(`Enquiry sent for ${targetCrop}!`);
      await loadProducts();
    } catch {
      setEnquiryError("Network error while sending enquiry.");
    } finally {
      setSubmittingEnquiry(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <Card>
        <CardContent className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="flex items-center gap-2 text-xl font-extrabold text-foreground sm:text-2xl">
              <Store className="h-6 w-6 text-primary" />
              MP Produce Marketplace
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {role === "farmer"
                ? "Post your harvest directly for buyers or compare MP listings."
                : "Browse fresh Madhya Pradesh produce and send enquiries directly to farmers."}
            </p>
          </div>
          <Button
            type="button"
            onClick={() => setShowAddForm((prev) => !prev)}
            variant={showAddForm ? "outline" : "default"}
          >
            {showAddForm ? (
              <>
                <X className="h-4 w-4" />
                Close Form
              </>
            ) : (
              <>
                <Plus className="h-5 w-5" />
                Add Listing
              </>
            )}
          </Button>
        </CardContent>
      </Card>

      {statusMessage && (
        <Card className="border-emerald-300 bg-emerald-50">
          <CardContent className="flex items-center justify-between gap-2 p-3.5 text-sm font-semibold text-emerald-950">
            <span className="flex items-center gap-2">
              <CheckCircle2 className="h-5 w-5 text-emerald-700" />
              {statusMessage}
            </span>
            <button
              type="button"
              onClick={() => setStatusMessage(null)}
              className="rounded p-1 hover:bg-emerald-100"
              aria-label="Dismiss notice"
            >
              <X className="h-4 w-4" />
            </button>
          </CardContent>
        </Card>
      )}

      {/* Add Listing Form */}
      {showAddForm && (
        <Card className="border-primary/30">
          <CardHeader>
            <CardTitle>Post New Produce Listing</CardTitle>
            <CardDescription>
              Add crop details, photo, and asking price. Mandi price hints help
              you price fairly.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreateListing} className="space-y-4">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-bold uppercase text-muted-foreground">
                    Seller Name
                  </label>
                  <input
                    required
                    value={sellerName}
                    onChange={(e) => setSellerName(e.target.value)}
                    placeholder="e.g., Ramesh Patidar"
                    className="h-11 w-full rounded-xl border bg-background px-3.5 text-sm outline-none focus:ring-2 focus:ring-ring"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold uppercase text-muted-foreground">
                    Crop Name
                  </label>
                  <input
                    required
                    value={cropName}
                    onChange={(e) => setCropName(e.target.value)}
                    placeholder="e.g., Sharbati Wheat, Soybean, Chana"
                    className="h-11 w-full rounded-xl border bg-background px-3.5 text-sm outline-none focus:ring-2 focus:ring-ring"
                  />
                </div>
              </div>

              {/* Mock Mandi Price Hint */}
              {mandiHint && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950">
                  <div>
                    <p className="font-bold">
                      Mandi Hint ({mandiHint.mandi}): ₹
                      {mandiHint.minPricePerQuintal.toLocaleString("en-IN")} – ₹
                      {mandiHint.maxPricePerQuintal.toLocaleString("en-IN")} /{" "}
                      {mandiHint.unit}
                    </p>
                    <p className="text-xs text-amber-800">
                      Modal rate: ₹
                      {mandiHint.modalPricePerQuintal.toLocaleString("en-IN")} /{" "}
                      {mandiHint.unit} ({mandiHint.updatedNote})
                    </p>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="bg-white"
                    onClick={() =>
                      setPricePerUnit(String(mandiHint.modalPricePerQuintal))
                    }
                  >
                    Use ₹{mandiHint.modalPricePerQuintal}
                  </Button>
                </div>
              )}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block text-xs font-bold uppercase text-muted-foreground">
                    Quantity
                  </label>
                  <input
                    required
                    type="number"
                    step="0.1"
                    min="0.1"
                    value={quantity}
                    onChange={(e) => setQuantity(e.target.value)}
                    placeholder="e.g., 40"
                    className="h-11 w-full rounded-xl border bg-background px-3.5 text-sm outline-none focus:ring-2 focus:ring-ring"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold uppercase text-muted-foreground">
                    Unit
                  </label>
                  <select
                    value={unit}
                    onChange={(e) =>
                      setUnit(
                        e.target.value as "quintal" | "kg" | "ton" | "bag"
                      )
                    }
                    className="h-11 w-full rounded-xl border bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-ring"
                  >
                    <option value="quintal">quintal</option>
                    <option value="kg">kg</option>
                    <option value="ton">ton</option>
                    <option value="bag">bag</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold uppercase text-muted-foreground">
                    Price per {unit} (₹)
                  </label>
                  <input
                    required
                    type="number"
                    min="1"
                    value={pricePerUnit}
                    onChange={(e) => setPricePerUnit(e.target.value)}
                    placeholder="e.g., 2950"
                    className="h-11 w-full rounded-xl border bg-background px-3.5 text-sm outline-none focus:ring-2 focus:ring-ring"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-bold uppercase text-muted-foreground">
                    Village / District Location
                  </label>
                  <input
                    required
                    value={locationText}
                    onChange={(e) => setLocationText(e.target.value)}
                    placeholder="e.g., Sehore, MP"
                    className="h-11 w-full rounded-xl border bg-background px-3.5 text-sm outline-none focus:ring-2 focus:ring-ring"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold uppercase text-muted-foreground">
                    Produce Photo (optional)
                  </label>
                  <label className="flex h-11 cursor-pointer items-center gap-2 rounded-xl border bg-background px-3.5 text-sm text-muted-foreground hover:bg-muted/50">
                    <Upload className="h-4 w-4 shrink-0 text-primary" />
                    <span className="truncate">
                      {imageFile ? imageFile.name : "Choose JPG or PNG photo"}
                    </span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/gif"
                      className="hidden"
                      onChange={(e) =>
                        setImageFile(e.target.files?.[0] ?? null)
                      }
                    />
                  </label>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold uppercase text-muted-foreground">
                  Description &amp; Quality Notes
                </label>
                <textarea
                  required
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Share harvest quality, moisture level, packing, and pickup notes..."
                  className="w-full rounded-xl border bg-background p-3 text-sm outline-none focus:ring-2 focus:ring-ring"
                />
              </div>

              {addError && (
                <p className="rounded-xl bg-red-50 px-3 py-2 text-sm font-medium text-red-900">
                  {addError}
                </p>
              )}

              <Button
                type="submit"
                size="lg"
                disabled={submittingProduct}
                className="w-full sm:w-auto"
              >
                {submittingProduct ? (
                  <>
                    <Loader2 className="h-5 w-5 animate-spin" />
                    Publishing...
                  </>
                ) : (
                  <>
                    <Plus className="h-5 w-5" />
                    Publish Listing
                  </>
                )}
              </Button>
            </form>
          </CardContent>
        </Card>
      )}

      {/* Search & Crop Filter */}
      <div className="space-y-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search crop, seller name, or MP district..."
            className="h-12 w-full rounded-xl border bg-card pl-11 pr-4 text-base shadow-sm outline-none focus:ring-2 focus:ring-ring"
          />
        </div>

        <div className="flex flex-wrap gap-2">
          {CROP_FILTER_CHIPS.map((chip) => {
            const active = selectedCrop === chip;
            return (
              <button
                key={chip}
                type="button"
                onClick={() => setSelectedCrop(chip)}
                className={`rounded-full border px-3.5 py-1.5 text-sm font-semibold transition-colors ${
                  active
                    ? "border-primary bg-primary text-primary-foreground"
                    : "bg-card text-muted-foreground hover:bg-muted hover:text-foreground"
                }`}
              >
                {chip}
              </button>
            );
          })}
        </div>
      </div>

      {/* Product Listings Grid */}
      {loading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {[1, 2, 3, 4].map((idx) => (
            <Card key={idx} className="overflow-hidden">
              <Skeleton className="h-44 w-full rounded-none" />
              <CardHeader className="pb-2">
                <Skeleton className="h-6 w-40" />
                <Skeleton className="h-4 w-52" />
              </CardHeader>
              <CardContent className="space-y-3">
                <Skeleton className="h-12 w-full" />
                <Skeleton className="h-9 w-32" />
              </CardContent>
            </Card>
          ))}
        </div>
      ) : loadError ? (
        <Card className="border-red-200 bg-red-50">
          <CardContent className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2.5 text-sm font-semibold text-red-900">
              <AlertTriangle className="h-5 w-5 shrink-0 text-red-600" />
              {loadError}
            </div>
            <Button type="button" size="sm" variant="outline" onClick={loadProducts}>
              <RefreshCw className="h-4 w-4" />
              Retry
            </Button>
          </CardContent>
        </Card>
      ) : products.length === 0 ? (
        <Card>
          <CardContent className="p-6 text-center text-sm text-muted-foreground">
            No matching listings found. Try clearing your filter or search.
          </CardContent>
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {products.map((item) => (
            <Card key={item.id} className="flex flex-col overflow-hidden">
              <div className="relative h-44 w-full bg-muted/40">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={item.imageUrl}
                  alt={item.crop}
                  className="h-full w-full object-cover"
                />
                <Badge className="absolute right-3 top-3 bg-emerald-700 text-sm font-bold text-white shadow">
                  <IndianRupee className="mr-0.5 h-3.5 w-3.5" />
                  {item.pricePerUnit.toLocaleString("en-IN")} / {item.unit}
                </Badge>
              </div>
              <CardHeader className="pb-2">
                <div className="flex items-start justify-between gap-2">
                  <CardTitle className="text-lg">{item.crop}</CardTitle>
                  <Badge variant="secondary">
                    <Package className="mr-1 h-3.5 w-3.5" />
                    {item.quantity} {item.unit}
                  </Badge>
                </div>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium text-muted-foreground">
                  <span className="flex items-center gap-1">
                    <User className="h-3.5 w-3.5 text-primary" />
                    {item.sellerName}
                  </span>
                  <span className="flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5 text-amber-700" />
                    {item.location}
                  </span>
                </div>
              </CardHeader>
              <CardContent className="flex flex-1 flex-col justify-between gap-3 pt-1">
                <p className="text-sm text-foreground/90">{item.description}</p>
                <div className="flex items-center justify-between gap-2 pt-1">
                  <span className="flex items-center gap-1 text-xs font-semibold text-muted-foreground">
                    <Tag className="h-3.5 w-3.5" />
                    {item._count?.enquiries ?? 0} enquiries
                  </span>
                  <Button
                    type="button"
                    size="sm"
                    onClick={() => {
                      setEnquiryError(null);
                      setEnquiryTarget(item);
                    }}
                  >
                    <MessageSquarePlus className="h-4 w-4" />
                    Send Enquiry
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Send Enquiry Modal */}
      {enquiryTarget && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-4 sm:items-center"
          role="dialog"
          aria-modal="true"
          aria-labelledby="enquiry-modal-title"
        >
          <Card className="w-full max-w-md shadow-xl">
            <CardHeader>
              <div className="flex items-start justify-between gap-2">
                <div>
                  <CardTitle id="enquiry-modal-title">
                    Enquire: {enquiryTarget.crop}
                  </CardTitle>
                  <CardDescription>
                    Seller: {enquiryTarget.sellerName} • {enquiryTarget.location}{" "}
                    • ₹{enquiryTarget.pricePerUnit.toLocaleString("en-IN")}/
                    {enquiryTarget.unit}
                  </CardDescription>
                </div>
                <button
                  type="button"
                  onClick={() => setEnquiryTarget(null)}
                  className="rounded-lg p-1.5 text-muted-foreground hover:bg-muted"
                  aria-label="Close modal"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSendEnquiry} className="space-y-3.5">
                <div>
                  <label className="mb-1 block text-xs font-bold uppercase text-muted-foreground">
                    Your Name
                  </label>
                  <input
                    required
                    value={buyerName}
                    onChange={(e) => setBuyerName(e.target.value)}
                    placeholder="e.g., Ankit Traders, Indore"
                    className="h-11 w-full rounded-xl border bg-background px-3.5 text-sm outline-none focus:ring-2 focus:ring-ring"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-bold uppercase text-muted-foreground">
                    Message / Offer
                  </label>
                  <textarea
                    required
                    rows={3}
                    value={enquiryMessage}
                    onChange={(e) => setEnquiryMessage(e.target.value)}
                    placeholder="e.g., Interested in 15 quintals. Please share phone number and pickup availability."
                    className="w-full rounded-xl border bg-background p-3 text-sm outline-none focus:ring-2 focus:ring-ring"
                  />
                </div>

                {enquiryError && (
                  <p className="rounded-xl bg-red-50 px-3 py-2 text-sm font-medium text-red-900">
                    {enquiryError}
                  </p>
                )}

                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setEnquiryTarget(null)}
                    className="flex-1"
                  >
                    Cancel
                  </Button>
                  <Button
                    type="submit"
                    disabled={submittingEnquiry}
                    className="flex-1"
                  >
                    {submittingEnquiry ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Sending...
                      </>
                    ) : (
                      "Send Enquiry"
                    )}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
