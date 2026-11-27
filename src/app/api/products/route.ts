import { NextResponse } from "next/server";
import { mkdir, writeFile } from "fs/promises";
import path from "path";
import { randomUUID } from "crypto";
import { z } from "zod";
import { prisma } from "@/lib/prisma";

const QuerySchema = z.object({
  q: z.string().trim().max(100).optional(),
  crop: z.string().trim().max(80).optional(),
});

const CreateProductSchema = z.object({
  sellerName: z.string().trim().min(2, "Seller name is required").max(80),
  crop: z.string().trim().min(2, "Crop name is required").max(80),
  quantity: z.coerce.number().positive("Quantity must be greater than 0").max(100000),
  unit: z.enum(["quintal", "kg", "ton", "bag"]),
  pricePerUnit: z.coerce.number().positive("Price must be greater than 0").max(1000000),
  description: z.string().trim().min(5, "Add a short description").max(1000),
  location: z.string().trim().min(2, "Location is required").max(120),
});

const IMAGE_MIME_TO_EXT: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/jpg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
  "image/gif": "gif",
};

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

function pickFallbackImage(crop: string): string {
  const c = crop.toLowerCase();
  if (c.includes("soy")) return "/images/crops/soybean.svg";
  if (c.includes("chana") || c.includes("gram")) return "/images/crops/chana.svg";
  if (c.includes("toor") || c.includes("arhar")) return "/images/crops/toor.svg";
  if (c.includes("onion") || c.includes("pyaz")) return "/images/crops/onion.svg";
  if (c.includes("coriander") || c.includes("dhaniya")) return "/images/crops/coriander.svg";
  if (c.includes("paddy") || c.includes("rice") || c.includes("dhan")) return "/images/crops/paddy.svg";
  if (c.includes("garlic") || c.includes("lahsun")) return "/images/crops/garlic.svg";
  return "/images/crops/wheat.svg";
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const parsed = QuerySchema.safeParse({
    q: searchParams.get("q") ?? undefined,
    crop: searchParams.get("crop") ?? undefined,
  });

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid filter parameters" },
      { status: 400 }
    );
  }

  const { q, crop } = parsed.data;
  const products = await prisma.product.findMany({
    orderBy: { createdAt: "desc" },
    include: {
      _count: {
        select: { enquiries: true },
      },
    },
  });

  const filtered = products.filter((item) => {
    const matchesCrop =
      !crop ||
      crop.toLowerCase() === "all" ||
      item.crop.toLowerCase().includes(crop.toLowerCase());

    const query = q?.toLowerCase();
    const matchesSearch =
      !query ||
      item.crop.toLowerCase().includes(query) ||
      item.sellerName.toLowerCase().includes(query) ||
      item.location.toLowerCase().includes(query) ||
      item.description.toLowerCase().includes(query);

    return matchesCrop && matchesSearch;
  });

  return NextResponse.json({ products: filtered });
}

export async function POST(request: Request) {
  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json(
      { error: "Expected multipart/form-data" },
      { status: 400 }
    );
  }

  const parsed = CreateProductSchema.safeParse({
    sellerName: formData.get("sellerName"),
    crop: formData.get("crop"),
    quantity: formData.get("quantity"),
    unit: formData.get("unit"),
    pricePerUnit: formData.get("pricePerUnit"),
    description: formData.get("description"),
    location: formData.get("location"),
  });

  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Please check all listing fields",
        details: parsed.error.flatten().fieldErrors,
      },
      { status: 400 }
    );
  }

  let imageUrl = pickFallbackImage(parsed.data.crop);
  const fileEntry = formData.get("image");

  if (fileEntry instanceof File && fileEntry.size > 0) {
    const ext = IMAGE_MIME_TO_EXT[fileEntry.type];
    if (!ext) {
      return NextResponse.json(
        { error: "Image must be JPG, PNG, WEBP, or GIF." },
        { status: 400 }
      );
    }
    if (fileEntry.size > MAX_IMAGE_BYTES) {
      return NextResponse.json(
        { error: "Image must be under 5 MB." },
        { status: 400 }
      );
    }

    const uploadsDir = path.join(process.cwd(), "public", "uploads");
    await mkdir(uploadsDir, { recursive: true });
    const filename = `${randomUUID()}.${ext}`;
    const bytes = Buffer.from(await fileEntry.arrayBuffer());
    await writeFile(path.join(uploadsDir, filename), bytes);
    imageUrl = `/uploads/${filename}`;
  }

  const product = await prisma.product.create({
    data: {
      ...parsed.data,
      imageUrl,
    },
    include: {
      _count: {
        select: { enquiries: true },
      },
    },
  });

  return NextResponse.json({ product }, { status: 201 });
}
