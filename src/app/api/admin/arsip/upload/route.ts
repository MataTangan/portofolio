import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const MAX_FILE_SIZE = 15 * 1024 * 1024;

const ALLOWED_EXTENSIONS = new Set([".png", ".jpg", ".jpeg", ".webp", ".svg"]);
const ALLOWED_MIME_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/svg+xml",
]);

function sanitizeEntryId(rawEntryId: FormDataEntryValue | null): string {
  if (typeof rawEntryId !== "string") return "shared";
  const clean = rawEntryId
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, "");
  return clean || "shared";
}

function sanitizeImageFilename(originalName: string): string | null {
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

  const stem = cleanStem || "image";
  const suffix = Date.now().toString(36);
  return `${stem}-${suffix}${ext}`;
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
    return NextResponse.json({ error: "No file uploaded" }, { status: 400 });
  }

  if (file.size === 0) {
    return NextResponse.json(
      { error: "Uploaded file is empty" },
      { status: 400 }
    );
  }

  if (file.size > MAX_FILE_SIZE) {
    return NextResponse.json(
      { error: "File exceeds 15 MB limit" },
      { status: 400 }
    );
  }

  const safeFilename = sanitizeImageFilename(file.name);
  if (!safeFilename || (file.type && !ALLOWED_MIME_TYPES.has(file.type))) {
    return NextResponse.json(
      { error: "Only .png, .jpg, .jpeg, .webp, and .svg files are supported" },
      { status: 400 }
    );
  }

  const safeEntryId = sanitizeEntryId(
    formData.get("entryId") ?? formData.get("workId")
  );
  const archiveRoot = path.resolve(process.cwd(), "public", "archive");
  const targetDir = path.resolve(archiveRoot, safeEntryId);
  const targetPath = path.resolve(targetDir, safeFilename);

  if (!targetPath.startsWith(archiveRoot + path.sep)) {
    return NextResponse.json(
      { error: "Invalid destination path" },
      { status: 400 }
    );
  }

  await mkdir(targetDir, { recursive: true });
  const buffer = Buffer.from(await file.arrayBuffer());
  await writeFile(targetPath, buffer);

  return NextResponse.json({
    url: `/archive/${safeEntryId}/${safeFilename}`,
  });
}
