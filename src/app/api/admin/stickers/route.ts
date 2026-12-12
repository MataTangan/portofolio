import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import {
  PROJECT_CATEGORIES,
  type ArchiveSection,
  type CanvasSticker,
  type ProjectCategory,
  type StickerShape,
  type StickerTone,
} from "@/data/portfolio";
import {
  readExperiences,
  readStickers,
  readWorks,
  saveStickers,
} from "@/lib/archivePagesStore";

const VALID_CATEGORIES = new Set<ProjectCategory>(PROJECT_CATEGORIES);

const VALID_SHAPES = new Set<StickerShape>([
  "cutout",
  "ticket",
  "polaroid",
  "starburst",
  "pill",
  "blob",
  "custom-svg",
]);

const VALID_SECTIONS = new Set<ArchiveSection>([
  "works",
  "experience",
  "community",
]);

const VALID_TONES = new Set<StickerTone>([
  "cream",
  "manila",
  "charcoal",
  "terracotta",
]);

function isNonEmptyString(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0;
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function validateSticker(entry: unknown, index: number): string | null {
  if (!entry || typeof entry !== "object") {
    return `Sticker at index ${index} must be an object.`;
  }
  const s = entry as Partial<CanvasSticker>;

  if (!isNonEmptyString(s.id)) {
    return `Sticker at index ${index} is missing a valid id.`;
  }
  if (!isNonEmptyString(s.index)) {
    return `Sticker "${s.id}" is missing a valid index.`;
  }
  if (!isNonEmptyString(s.title)) {
    return `Sticker "${s.id}" is missing a title.`;
  }
  if (!s.category || !VALID_CATEGORIES.has(s.category)) {
    return `Sticker "${s.id}" has an invalid category.`;
  }
  if (!isNonEmptyString(s.year)) {
    return `Sticker "${s.id}" is missing a year.`;
  }
  if (!s.shape || !VALID_SHAPES.has(s.shape)) {
    return `Sticker "${s.id}" has an invalid shape.`;
  }
  if (!s.tone || !VALID_TONES.has(s.tone)) {
    return `Sticker "${s.id}" has an invalid tone.`;
  }
  if (
    !isFiniteNumber(s.leftPercent) ||
    !isFiniteNumber(s.topPercent) ||
    !isFiniteNumber(s.rotation)
  ) {
    return `Sticker "${s.id}" has invalid position or rotation coordinates.`;
  }
  if (s.width !== undefined && !isFiniteNumber(s.width)) {
    return `Sticker "${s.id}" has an invalid width.`;
  }
  if (s.whiteOutline !== undefined && typeof s.whiteOutline !== "boolean") {
    return `Sticker "${s.id}" has an invalid whiteOutline value.`;
  }
  if (
    s.whiteOutlineWidth !== undefined &&
    (!isFiniteNumber(s.whiteOutlineWidth) ||
      s.whiteOutlineWidth < 0 ||
      s.whiteOutlineWidth > 64)
  ) {
    return `Sticker "${s.id}" has an invalid whiteOutlineWidth.`;
  }
  if (s.linkedEntry !== undefined) {
    if (
      !s.linkedEntry ||
      typeof s.linkedEntry !== "object" ||
      Array.isArray(s.linkedEntry)
    ) {
      return `Sticker "${s.id}" has an invalid linkedEntry.`;
    }
    const link = s.linkedEntry as { section?: unknown; id?: unknown };
    if (
      typeof link.section !== "string" ||
      !VALID_SECTIONS.has(link.section as ArchiveSection) ||
      !isNonEmptyString(link.id)
    ) {
      return `Sticker "${s.id}" has an invalid linkedEntry target.`;
    }
  }

  return null;
}

export async function GET() {
  if (process.env.NODE_ENV !== "development") {
    return NextResponse.json(
      { error: "Not available in production" },
      { status: 403 }
    );
  }

  try {
    const [stickers, works, experiences] = await Promise.all([
      readStickers(),
      readWorks(),
      readExperiences(),
    ]);
    return NextResponse.json(
      {
        stickers,
        entries: {
          works: works.map((w) => ({ id: w.id, label: w.title, meta: w.year })),
          experience: experiences.experience.map((e) => ({
            id: e.id,
            label: e.role,
            meta: e.organization,
          })),
          community: experiences.otherExperience.map((c) => ({
            id: c.id,
            label: c.role,
            meta: c.organization,
          })),
        },
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch {
    return NextResponse.json(
      { error: "Failed to read stickers data." },
      { status: 500 }
    );
  }
}

export async function PUT(request: NextRequest) {
  if (process.env.NODE_ENV !== "development") {
    return NextResponse.json(
      { error: "Not available in production" },
      { status: 403 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON payload." },
      { status: 400 }
    );
  }

  if (!body || typeof body !== "object" || !Array.isArray((body as { stickers?: unknown }).stickers)) {
    return NextResponse.json(
      { error: "Payload must include a stickers array." },
      { status: 400 }
    );
  }

  const stickers = (body as { stickers: unknown[] }).stickers;
  const seenIds = new Set<string>();
  for (let i = 0; i < stickers.length; i += 1) {
    const err = validateSticker(stickers[i], i);
    if (err) {
      return NextResponse.json({ error: err }, { status: 400 });
    }
    const id = (stickers[i] as CanvasSticker).id;
    if (seenIds.has(id)) {
      return NextResponse.json(
        { error: `Duplicate sticker id "${id}".` },
        { status: 400 }
      );
    }
    seenIds.add(id);
  }

  try {
    const persisted = await saveStickers(stickers as CanvasSticker[]);
    revalidatePath("/");
    revalidatePath("/arsip");
    revalidatePath("/projects");
    return NextResponse.json({ ok: true, stickers: persisted });
  } catch {
    return NextResponse.json(
      { error: "Failed to persist stickers data." },
      { status: 500 }
    );
  }
}
