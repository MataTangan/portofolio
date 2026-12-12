import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import type { ProjectCategory } from "@/data/portfolio";
import { sanitizeArchiveBlocks } from "@/lib/archiveBlocks";
import {
  createArchiveEntry,
  deleteArchiveEntry,
  updateArchiveEntry,
  type ArchiveSection,
  type ExperienceMetaPatch,
  type WorkMetaPatch,
} from "@/lib/archivePagesStore";

const VALID_SECTIONS = new Set<ArchiveSection>([
  "works",
  "experience",
  "community",
]);

const VALID_CATEGORIES = new Set<ProjectCategory>([
  "Brand",
  "Editorial",
  "Interface",
  "Archive",
]);

function revalidatePortfolioRoutes() {
  revalidatePath("/");
  revalidatePath("/arsip");
  revalidatePath("/projects");
}

function devOnlyError() {
  if (process.env.NODE_ENV !== "development") {
    return NextResponse.json(
      { error: "Not available in production" },
      { status: 403 }
    );
  }
  return null;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function sanitizeStringList(value: unknown): string[] | undefined {
  if (!Array.isArray(value)) return undefined;
  return value
    .filter((item): item is string => typeof item === "string")
    .map((item) => item.trim())
    .filter((item) => item.length > 0);
}

function parseWorkMeta(raw: unknown): WorkMetaPatch | null {
  if (raw === undefined) return {};
  if (!isRecord(raw)) return null;

  const patch: WorkMetaPatch = {};
  if (raw.title !== undefined) {
    if (typeof raw.title !== "string" || raw.title.trim().length === 0) {
      return null;
    }
    patch.title = raw.title.trim();
  }
  if (raw.subtitle !== undefined) {
    if (typeof raw.subtitle !== "string") return null;
    patch.subtitle = raw.subtitle;
  }
  if (raw.category !== undefined) {
    if (
      typeof raw.category !== "string" ||
      !VALID_CATEGORIES.has(raw.category as ProjectCategory)
    ) {
      return null;
    }
    patch.category = raw.category as ProjectCategory;
  }
  if (raw.year !== undefined) {
    if (typeof raw.year !== "string" || raw.year.trim().length === 0) {
      return null;
    }
    patch.year = raw.year.trim();
  }
  if (raw.role !== undefined) {
    if (typeof raw.role !== "string") return null;
    patch.role = raw.role;
  }
  if (raw.summary !== undefined) {
    if (typeof raw.summary !== "string") return null;
    patch.summary = raw.summary;
  }
  if (raw.deliverables !== undefined) {
    const list = sanitizeStringList(raw.deliverables);
    if (!list) return null;
    patch.deliverables = list;
  }
  if (raw.tools !== undefined) {
    const list = sanitizeStringList(raw.tools);
    if (!list) return null;
    patch.tools = list;
  }
  if (raw.externalUrl !== undefined) {
    if (typeof raw.externalUrl !== "string") return null;
    patch.externalUrl = raw.externalUrl;
  }

  return patch;
}

function parseExperienceMeta(raw: unknown): ExperienceMetaPatch | null {
  if (raw === undefined) return {};
  if (!isRecord(raw)) return null;

  const patch: ExperienceMetaPatch = {};
  if (raw.role !== undefined) {
    if (typeof raw.role !== "string" || raw.role.trim().length === 0) {
      return null;
    }
    patch.role = raw.role.trim();
  }
  if (raw.organization !== undefined) {
    if (typeof raw.organization !== "string") return null;
    patch.organization = raw.organization;
  }
  if (raw.period !== undefined) {
    if (typeof raw.period !== "string") return null;
    patch.period = raw.period;
  }
  if (raw.location !== undefined) {
    if (typeof raw.location !== "string") return null;
    patch.location = raw.location;
  }
  if (raw.summary !== undefined) {
    if (typeof raw.summary !== "string") return null;
    patch.summary = raw.summary;
  }
  if (raw.bullets !== undefined) {
    const list = sanitizeStringList(raw.bullets);
    if (!list) return null;
    patch.bullets = list;
  }

  return patch;
}

export async function POST(request: NextRequest) {
  const blocked = devOnlyError();
  if (blocked) return blocked;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  if (!isRecord(body)) {
    return NextResponse.json(
      { error: "Request body must be an object" },
      { status: 400 }
    );
  }

  const section = body.section;
  if (
    typeof section !== "string" ||
    !VALID_SECTIONS.has(section as ArchiveSection)
  ) {
    return NextResponse.json({ error: "Invalid section" }, { status: 400 });
  }

  try {
    const result = await createArchiveEntry(section as ArchiveSection);
    revalidatePortfolioRoutes();
    return NextResponse.json({
      ok: true,
      section,
      entry: result.entry,
      page: result.page,
    });
  } catch {
    return NextResponse.json(
      { error: "Failed to create archive entry" },
      { status: 500 }
    );
  }
}

export async function PUT(request: NextRequest) {
  const blocked = devOnlyError();
  if (blocked) return blocked;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  if (!isRecord(body)) {
    return NextResponse.json(
      { error: "Request body must be an object" },
      { status: 400 }
    );
  }

  const sectionRaw = body.section ?? "works";
  if (
    typeof sectionRaw !== "string" ||
    !VALID_SECTIONS.has(sectionRaw as ArchiveSection)
  ) {
    return NextResponse.json({ error: "Invalid section" }, { status: 400 });
  }
  const section = sectionRaw as ArchiveSection;

  const id = body.id ?? body.workId;
  if (typeof id !== "string" || id.trim().length === 0) {
    return NextResponse.json({ error: "Missing entry id" }, { status: 400 });
  }

  const sanitizedBlocks = sanitizeArchiveBlocks(body.blocks);
  if (!sanitizedBlocks) {
    return NextResponse.json(
      { error: "Invalid blocks payload" },
      { status: 400 }
    );
  }

  const meta =
    section === "works"
      ? parseWorkMeta(body.meta)
      : parseExperienceMeta(body.meta);

  if (!meta) {
    return NextResponse.json(
      { error: "Invalid metadata fields" },
      { status: 400 }
    );
  }

  try {
    const updated = await updateArchiveEntry(
      section,
      id.trim(),
      meta,
      sanitizedBlocks
    );
    if (!updated) {
      return NextResponse.json({ error: "Entry not found" }, { status: 404 });
    }
    revalidatePortfolioRoutes();
    return NextResponse.json({
      ok: true,
      section,
      id: id.trim(),
      entry: updated.entry,
      page: updated.page,
    });
  } catch {
    return NextResponse.json(
      { error: "Failed to persist archive entry" },
      { status: 500 }
    );
  }
}

export async function DELETE(request: NextRequest) {
  const blocked = devOnlyError();
  if (blocked) return blocked;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  if (!isRecord(body)) {
    return NextResponse.json(
      { error: "Request body must be an object" },
      { status: 400 }
    );
  }

  const section = body.section;
  const id = body.id;
  if (
    typeof section !== "string" ||
    !VALID_SECTIONS.has(section as ArchiveSection) ||
    typeof id !== "string" ||
    id.trim().length === 0
  ) {
    return NextResponse.json(
      { error: "Invalid section or entry id" },
      { status: 400 }
    );
  }

  try {
    const deleted = await deleteArchiveEntry(
      section as ArchiveSection,
      id.trim()
    );
    if (!deleted) {
      return NextResponse.json({ error: "Entry not found" }, { status: 404 });
    }
    revalidatePortfolioRoutes();
    return NextResponse.json({ ok: true, section, id: id.trim() });
  } catch {
    return NextResponse.json(
      { error: "Failed to delete archive entry" },
      { status: 500 }
    );
  }
}
