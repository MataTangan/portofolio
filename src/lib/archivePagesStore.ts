import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import staticArchivePages from "@/data/archive-pages.json";
import {
  INITIAL_STICKERS,
  SITE_PROFILE,
  type CanvasSticker,
  type ExperienceEntry,
  type ProjectCategory,
} from "@/data/portfolio";
import type {
  ArchiveBlock,
  ArchivePagesMap,
  WorkArchivePage,
} from "@/lib/archiveBlocks";

export type ArchiveSection = "works" | "experience" | "community";

export interface ExperiencesData {
  experience: ExperienceEntry[];
  otherExperience: ExperienceEntry[];
}

export interface WorkMetaPatch {
  title?: string;
  subtitle?: string;
  category?: ProjectCategory;
  year?: string;
  role?: string;
  summary?: string;
  deliverables?: string[];
  tools?: string[];
  externalUrl?: string;
}

export interface ExperienceMetaPatch {
  role?: string;
  organization?: string;
  period?: string;
  location?: string;
  summary?: string;
  bullets?: string[];
}

const DATA_DIR = path.resolve(process.cwd(), "src", "data");
const ARCHIVE_DATA_PATH = path.resolve(DATA_DIR, "archive-pages.json");
const STICKERS_DATA_PATH = path.resolve(DATA_DIR, "stickers.json");
const EXPERIENCES_DATA_PATH = path.resolve(DATA_DIR, "experiences.json");

export async function readArchivePages(): Promise<ArchivePagesMap> {
  if (process.env.NODE_ENV !== "development") {
    return staticArchivePages as ArchivePagesMap;
  }

  try {
    const raw = await readFile(ARCHIVE_DATA_PATH, "utf8");
    const parsed = JSON.parse(raw) as unknown;
    if (typeof parsed === "object" && parsed !== null && !Array.isArray(parsed)) {
      return parsed as ArchivePagesMap;
    }
    return staticArchivePages as ArchivePagesMap;
  } catch {
    return staticArchivePages as ArchivePagesMap;
  }
}

export async function readStickers(): Promise<CanvasSticker[]> {
  if (process.env.NODE_ENV !== "development") {
    return INITIAL_STICKERS;
  }

  try {
    const raw = await readFile(STICKERS_DATA_PATH, "utf8");
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? (parsed as CanvasSticker[]) : INITIAL_STICKERS;
  } catch {
    return INITIAL_STICKERS;
  }
}

export async function readExperiences(): Promise<ExperiencesData> {
  if (process.env.NODE_ENV !== "development") {
    return {
      experience: SITE_PROFILE.experience,
      otherExperience: SITE_PROFILE.otherExperience,
    };
  }

  try {
    const raw = await readFile(EXPERIENCES_DATA_PATH, "utf8");
    const parsed = JSON.parse(raw) as Partial<ExperiencesData> | null;
    if (
      parsed &&
      Array.isArray(parsed.experience) &&
      Array.isArray(parsed.otherExperience)
    ) {
      return {
        experience: parsed.experience,
        otherExperience: parsed.otherExperience,
      };
    }
    return {
      experience: SITE_PROFILE.experience,
      otherExperience: SITE_PROFILE.otherExperience,
    };
  } catch {
    return {
      experience: SITE_PROFILE.experience,
      otherExperience: SITE_PROFILE.otherExperience,
    };
  }
}

export async function writeStickers(stickers: CanvasSticker[]): Promise<void> {
  await writeFile(
    STICKERS_DATA_PATH,
    `${JSON.stringify(stickers, null, 2)}\n`,
    "utf8"
  );
}

export async function writeExperiences(data: ExperiencesData): Promise<void> {
  await writeFile(
    EXPERIENCES_DATA_PATH,
    `${JSON.stringify(data, null, 2)}\n`,
    "utf8"
  );
}

export async function writeArchivePagesMap(map: ArchivePagesMap): Promise<void> {
  await writeFile(
    ARCHIVE_DATA_PATH,
    `${JSON.stringify(map, null, 2)}\n`,
    "utf8"
  );
}

export async function writeWorkArchivePage(
  workId: string,
  blocks: ArchiveBlock[]
): Promise<WorkArchivePage> {
  const current = await readArchivePages();
  const nextPage: WorkArchivePage = {
    blocks,
    updatedAt: new Date().toISOString(),
  };

  await writeArchivePagesMap({
    ...current,
    [workId]: nextPage,
  });

  return nextPage;
}

const DEFAULT_VISIBLE_SPOTS: Array<[number, number]> = [
  [23, 24],
  [64, 24],
  [23, 66],
  [64, 66],
  [43, 20],
  [43, 70],
];

export async function syncStickersWithArchivePages(
  stickers: CanvasSticker[]
): Promise<CanvasSticker[]> {
  const prevStickers = await readStickers();
  const currentPages = await readArchivePages();

  const normalized: CanvasSticker[] = stickers.map((s, i) => ({
    ...s,
    index: String(i + 1).padStart(2, "0"),
    summary: s.summary ?? "",
    role: s.role ?? "",
    deliverables: Array.isArray(s.deliverables) ? s.deliverables : [],
    tools: Array.isArray(s.tools) ? s.tools : [],
    highlights: Array.isArray(s.highlights) ? s.highlights : [],
  }));

  await writeStickers(normalized);

  const prevIds = new Set(prevStickers.map((s) => s.id));
  const nextIds = new Set(normalized.map((s) => s.id));
  const nextPages: ArchivePagesMap = { ...currentPages };
  let pagesChanged = false;
  const now = new Date().toISOString();

  for (const sticker of normalized) {
    if (!(sticker.id in nextPages)) {
      nextPages[sticker.id] = { blocks: [], updatedAt: now };
      pagesChanged = true;
    }
  }

  for (const prevId of prevIds) {
    if (!nextIds.has(prevId) && prevId in nextPages) {
      delete nextPages[prevId];
      pagesChanged = true;
    }
  }

  if (pagesChanged) {
    await writeArchivePagesMap(nextPages);
  }

  return normalized;
}

export async function createArchiveEntry(section: ArchiveSection): Promise<{
  entry: CanvasSticker | ExperienceEntry;
  page: WorkArchivePage;
}> {
  const nowSuffix = Date.now().toString(36);
  const currentYear = String(new Date().getFullYear());
  const emptyPage: WorkArchivePage = {
    blocks: [],
    updatedAt: new Date().toISOString(),
  };
  const currentPages = await readArchivePages();

  if (section === "works") {
    const stickers = await readStickers();
    const id = `work-${nowSuffix}`;
    const index = String(stickers.length + 1).padStart(2, "0");
    const [leftPercent, topPercent] =
      DEFAULT_VISIBLE_SPOTS[stickers.length % DEFAULT_VISIBLE_SPOTS.length];
    const newSticker: CanvasSticker = {
      id,
      index,
      title: "Untitled Project",
      subtitle: "",
      category: "Branding",
      year: currentYear,
      shape: "ticket",
      tone: "cream",
      leftPercent,
      topPercent,
      rotation: -2,
      width: 238,
      summary: "",
      role: "",
      deliverables: [],
      tools: [],
      highlights: [],
    };

    await writeStickers([...stickers, newSticker]);
    await writeArchivePagesMap({ ...currentPages, [id]: emptyPage });
    return { entry: newSticker, page: emptyPage };
  }

  const experiences = await readExperiences();
  const id = `${section === "experience" ? "exp" : "comm"}-${nowSuffix}`;
  const newEntry: ExperienceEntry = {
    id,
    role:
      section === "experience"
        ? "Untitled Experience"
        : "Untitled Community Role",
    organization: "",
    period: currentYear,
    location: "",
    summary: "",
    bullets: [],
  };

  const nextExperiences: ExperiencesData =
    section === "experience"
      ? {
          ...experiences,
          experience: [...experiences.experience, newEntry],
        }
      : {
          ...experiences,
          otherExperience: [...experiences.otherExperience, newEntry],
        };

  await writeExperiences(nextExperiences);
  await writeArchivePagesMap({ ...currentPages, [id]: emptyPage });
  return { entry: newEntry, page: emptyPage };
}

export async function updateArchiveEntry(
  section: ArchiveSection,
  id: string,
  meta: WorkMetaPatch | ExperienceMetaPatch | undefined,
  blocks: ArchiveBlock[]
): Promise<{
  entry: CanvasSticker | ExperienceEntry;
  page: WorkArchivePage;
} | null> {
  const currentPages = await readArchivePages();
  const nextPage: WorkArchivePage = {
    blocks,
    updatedAt: new Date().toISOString(),
  };

  if (section === "works") {
    const stickers = await readStickers();
    const idx = stickers.findIndex((s) => s.id === id);
    if (idx === -1) return null;

    const existing = stickers[idx];
    const patch = (meta ?? {}) as WorkMetaPatch;
    const updated: CanvasSticker = {
      ...existing,
      title:
        typeof patch.title === "string" && patch.title.trim().length > 0
          ? patch.title.trim()
          : existing.title,
      subtitle:
        typeof patch.subtitle === "string"
          ? patch.subtitle.trim()
          : existing.subtitle,
      category: patch.category ?? existing.category,
      year:
        typeof patch.year === "string" && patch.year.trim().length > 0
          ? patch.year.trim()
          : existing.year,
      role: typeof patch.role === "string" ? patch.role.trim() : existing.role,
      summary:
        typeof patch.summary === "string"
          ? patch.summary.trim()
          : existing.summary,
      deliverables: Array.isArray(patch.deliverables)
        ? patch.deliverables
        : existing.deliverables,
      tools: Array.isArray(patch.tools) ? patch.tools : existing.tools,
      externalUrl:
        patch.externalUrl !== undefined
          ? patch.externalUrl.trim() || undefined
          : existing.externalUrl,
    };

    const nextStickers = stickers.map((s) => (s.id === id ? updated : s));
    await writeStickers(nextStickers);
    await writeArchivePagesMap({ ...currentPages, [id]: nextPage });
    return { entry: updated, page: nextPage };
  }

  const experiences = await readExperiences();
  const list =
    section === "experience"
      ? experiences.experience
      : experiences.otherExperience;
  const idx = list.findIndex((item) => item.id === id);
  if (idx === -1) return null;

  const existing = list[idx];
  const patch = (meta ?? {}) as ExperienceMetaPatch;
  const updated: ExperienceEntry = {
    ...existing,
    role:
      typeof patch.role === "string" && patch.role.trim().length > 0
        ? patch.role.trim()
        : existing.role,
    organization:
      typeof patch.organization === "string"
        ? patch.organization.trim()
        : existing.organization,
    period:
      typeof patch.period === "string"
        ? patch.period.trim()
        : existing.period,
    location:
      patch.location !== undefined
        ? patch.location.trim() || undefined
        : existing.location,
    summary:
      typeof patch.summary === "string"
        ? patch.summary.trim()
        : existing.summary,
    bullets: Array.isArray(patch.bullets) ? patch.bullets : existing.bullets,
  };

  const nextList = list.map((item) => (item.id === id ? updated : item));
  const nextExperiences: ExperiencesData =
    section === "experience"
      ? { ...experiences, experience: nextList }
      : { ...experiences, otherExperience: nextList };

  await writeExperiences(nextExperiences);
  await writeArchivePagesMap({ ...currentPages, [id]: nextPage });
  return { entry: updated, page: nextPage };
}

export async function deleteArchiveEntry(
  section: ArchiveSection,
  id: string
): Promise<boolean> {
  let removed = false;

  if (section === "works") {
    const stickers = await readStickers();
    const filtered = stickers.filter((s) => s.id !== id);
    if (filtered.length === stickers.length) return false;
    const nextStickers = filtered.map((s, i) => ({
      ...s,
      index: String(i + 1).padStart(2, "0"),
    }));
    await writeStickers(nextStickers);
    removed = true;
  } else {
    const experiences = await readExperiences();
    const list =
      section === "experience"
        ? experiences.experience
        : experiences.otherExperience;
    const nextList = list.filter((item) => item.id !== id);
    if (nextList.length === list.length) return false;

    const nextExperiences: ExperiencesData =
      section === "experience"
        ? { ...experiences, experience: nextList }
        : { ...experiences, otherExperience: nextList };
    await writeExperiences(nextExperiences);
    removed = true;
  }

  if (removed) {
    const currentPages = await readArchivePages();
    if (id in currentPages) {
      const rest = { ...currentPages };
      delete rest[id];
      await writeArchivePagesMap(rest);
    }
  }

  return removed;
}
