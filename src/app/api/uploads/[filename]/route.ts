import { NextResponse } from "next/server";
import { readFile } from "fs/promises";
import path from "path";
import { z } from "zod";

const FilenameSchema = z
  .string()
  .regex(/^[a-zA-Z0-9_-]+\.(jpg|jpeg|png|webp|gif)$/i);

const EXT_TO_MIME: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  gif: "image/gif",
};

export async function GET(
  _request: Request,
  context: { params: { filename: string } }
) {
  const parsed = FilenameSchema.safeParse(context.params.filename);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid filename" }, { status: 400 });
  }

  const filename = parsed.data;
  const filePath = path.join(process.cwd(), "public", "uploads", filename);
  const ext = filename.split(".").pop()?.toLowerCase() ?? "jpg";

  try {
    const data = await readFile(filePath);
    return new Response(data, {
      headers: {
        "Content-Type": EXT_TO_MIME[ext] ?? "application/octet-stream",
        "Cache-Control": "public, max-age=31536000, immutable",
      },
    });
  } catch {
    return NextResponse.json({ error: "File not found" }, { status: 404 });
  }
}
