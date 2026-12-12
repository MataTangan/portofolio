import { access, mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const MAX_FILE_SIZE = 10 * 1024 * 1024;

const ALLOWED_EXTENSIONS = new Set([".png", ".svg", ".webp"]);
const ALLOWED_MIME_TYPES = new Set([
  "image/png",
  "image/svg+xml",
  "image/webp",
]);

function sanitizeFilename(originalName: string): string | null {
  const base = path.basename(originalName);
  const ext = path.extname(base).toLowerCase();
  if (!ALLOWED_EXTENSIONS.has(ext)) {
    return null;
  }

  const rawStem = path.basename(base, path.extname(base)).toLowerCase();
  const cleanStem = rawStem
    .replace(/[^a-z0-9-_]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, "");

  const stem = cleanStem || `sticker-${Date.now()}`;
  return `${stem}${ext}`;
}

export async function POST(request: NextRequest) {
  if (process.env.NODE_ENV !== "development") {
    return NextResponse.json(
      { error: "Not available in production" },
      { status: 403 }
    );
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json(
      { error: "Invalid multipart form data" },
      { status: 400 }
    );
  }

  const file = formData.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json(
      { error: "No file uploaded" },
      { status: 400 }
    );
  }

  if (file.size === 0) {
    return NextResponse.json(
      { error: "Uploaded file is empty" },
      { status: 400 }
    );
  }

  if (file.size > MAX_FILE_SIZE) {
    return NextResponse.json(
      { error: "File exceeds 10 MB limit" },
      { status: 400 }
    );
  }

  const safeName = sanitizeFilename(file.name);
  if (!safeName || (file.type && !ALLOWED_MIME_TYPES.has(file.type))) {
    return NextResponse.json(
      { error: "Only .png, .svg, and .webp files are supported" },
      { status: 400 }
    );
  }

  const stickersDir = path.resolve(process.cwd(), "public", "stickers");

  let finalName = safeName;
  let targetPath = path.resolve(stickersDir, finalName);

  try {
    await access(targetPath);
    const ext = path.extname(safeName);
    const stem = path.basename(safeName, ext);
    finalName = `${stem}-${Date.now().toString(36)}${ext}`;
    targetPath = path.resolve(stickersDir, finalName);
  } catch {
    // File does not exist yet; keep sanitized filename
  }

  if (!targetPath.startsWith(stickersDir + path.sep)) {
    return NextResponse.json(
      { error: "Invalid destination path" },
      { status: 400 }
    );
  }

  await mkdir(stickersDir, { recursive: true });
  const buffer = Buffer.from(await file.arrayBuffer());
  await writeFile(targetPath, buffer);

  return NextResponse.json({ url: `/stickers/${finalName}` });
}
