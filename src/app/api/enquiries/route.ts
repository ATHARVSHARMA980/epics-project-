import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";

const CreateEnquirySchema = z.object({
  productId: z.string().trim().min(1, "Product is required"),
  buyerName: z.string().trim().min(2, "Please enter your name").max(80),
  message: z.string().trim().min(3, "Please enter a short message").max(1000),
});

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = CreateEnquirySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: "Please check your enquiry details",
        details: parsed.error.flatten().fieldErrors,
      },
      { status: 400 }
    );
  }

  const product = await prisma.product.findUnique({
    where: { id: parsed.data.productId },
    select: { id: true },
  });

  if (!product) {
    return NextResponse.json({ error: "Listing not found" }, { status: 404 });
  }

  const enquiry = await prisma.enquiry.create({
    data: {
      productId: parsed.data.productId,
      buyerName: parsed.data.buyerName,
      message: parsed.data.message,
    },
  });

  return NextResponse.json({ enquiry }, { status: 201 });
}
