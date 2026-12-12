"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { Desktop, FolderOpen } from "kubai-icons-react/duotone";
import {
  PROJECT_CATEGORIES,
  getArchiveEntryHref,
  type ArchiveSection,
  type CanvasSticker,
  type ProjectCategory,
  type StickerLink,
} from "@/data/portfolio";
import {
  DEFAULT_WHITE_OUTLINE_WIDTH,
  MAX_WHITE_OUTLINE_WIDTH,
  MIN_WHITE_OUTLINE_WIDTH,
} from "@/lib/inlineSvg";
import { VECTOR_SHAPES } from "@/lib/stickerShapes";
import StickerItem from "@/components/StickerItem";

const CATEGORIES: readonly ProjectCategory[] = PROJECT_CATEGORIES;

type PendingAction =
  | { type: "select"; id: string }
  | { type: "new" }
  | { type: "leave" }
  | { type: "open-project"; link: StickerLink }
  | { type: "open-arsip" }
  | { type: "delete" };

interface ArchiveEntryOption {
  id: string;
  label: string;
  meta: string;
}

type ArchiveEntriesMap = Record<ArchiveSection, ArchiveEntryOption[]>;

const EMPTY_ARCHIVE_ENTRIES: ArchiveEntriesMap = {
  works: [],
  experience: [],
  community: [],
};

function clampPercent(value: number, min = 0, max = 86): number {
  return Math.round(Math.min(max, Math.max(min, value)) * 10) / 10;
}

function getDefaultWidthForShape(shape: CanvasSticker["shape"]): number {
  switch (shape) {
    case "cutout":
      return 220;
    case "ticket":
      return 238;
    case "polaroid":
      return 228;
    case "starburst":
      return VECTOR_SHAPES.starburst.width;
    case "pill":
      return VECTOR_SHAPES.pill.width;
    case "blob":
      return VECTOR_SHAPES.blob.width;
    case "custom-svg":
      return 264;
  }
}

function getInitialStickerWidth(sticker: CanvasSticker): number {
  return sticker.width ?? getDefaultWidthForShape(sticker.shape);
}

function toEditableCopy(sticker: CanvasSticker): CanvasSticker {
  return {
    ...sticker,
    width: getInitialStickerWidth(sticker),
    whiteOutline: Boolean(sticker.whiteOutline),
    whiteOutlineWidth:
      sticker.whiteOutlineWidth ?? DEFAULT_WHITE_OUTLINE_WIDTH,
  };
}

function formatTitleFromFilename(filename: string): string {
  const stem = filename.replace(/\.[^/.]+$/, "");
  return stem
    .replace(/[-_]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

function getFilenameFromUrl(url: string): string {
  const clean = url.split("?")[0] ?? url;
  const parts = clean.split("/");
  return parts[parts.length - 1] || url;
}

function buildUniqueSlug(title: string, existing: CanvasSticker[]): string {
  const base = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, "");
  const stem = base ? `sticker-${base}` : `sticker-${Date.now().toString(36)}`;
  const used = new Set(existing.map((item) => item.id));
  if (!used.has(stem)) return stem;
  let suffix = 2;
  while (used.has(`${stem}-${suffix}`)) {
    suffix += 1;
  }
  return `${stem}-${suffix}`;
}

async function requestStickers(signal?: AbortSignal): Promise<{
  stickers?: CanvasSticker[];
  entries?: ArchiveEntriesMap;
  error?: string;
}> {
  const res = await fetch("/api/admin/stickers", {
    cache: "no-store",
    signal,
  });
  const payload = (await res.json()) as {
    stickers?: CanvasSticker[];
    entries?: ArchiveEntriesMap;
    error?: string;
  };
  if (!res.ok || !Array.isArray(payload.stickers)) {
    return { error: payload.error || "Could not load stickers." };
  }
  return {
    stickers: payload.stickers,
    entries: payload.entries ?? EMPTY_ARCHIVE_ENTRIES,
  };
}

function createDraftSticker(existingCount: number): CanvasSticker {
  const offsetStep = (existingCount % 5) * 6;
  return {
    id: `draft-${Date.now().toString(36)}`,
    index: String(existingCount + 1).padStart(2, "0"),
    title: "",
    category: "Branding",
    year: String(new Date().getFullYear()),
    shape: "cutout",
    tone: "cream",
    leftPercent: clampPercent(14 + offsetStep),
    topPercent: clampPercent(18 + offsetStep),
    rotation: 0,
    width: 220,
    dieCutBorder: true,
    whiteOutline: false,
    whiteOutlineWidth: DEFAULT_WHITE_OUTLINE_WIDTH,
    linkedEntry: undefined,
  };
}

function serializeLink(link: StickerLink): string {
  return `${link.section}::${link.id}`;
}

function parseLink(value: string): StickerLink | undefined {
  if (!value) return undefined;
  const sepIdx = value.indexOf("::");
  if (sepIdx === -1) return undefined;
  const section = value.slice(0, sepIdx) as ArchiveSection;
  const id = value.slice(sepIdx + 2);
  if (
    (section === "works" ||
      section === "experience" ||
      section === "community") &&
    id.length > 0
  ) {
    return { section, id };
  }
  return undefined;
}

function DeskAuthoringEditorContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialStickerId = searchParams.get("sticker");

  const [savedStickers, setSavedStickers] = useState<CanvasSticker[]>([]);
  const [archiveEntries, setArchiveEntries] = useState<ArchiveEntriesMap>(
    EMPTY_ARCHIVE_ENTRIES
  );
  const [activeDraft, setActiveDraft] = useState<CanvasSticker | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [isDirty, setIsDirty] = useState(false);

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [editorError, setEditorError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [pendingAction, setPendingAction] = useState<PendingAction | null>(null);

  const canvasRef = useRef<HTMLDivElement>(null);
  const topZRef = useRef(20);
  const [zOrder, setZOrder] = useState<Record<string, number>>({});
  const statusTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const hasUnsavedChanges = Boolean(activeDraft && (isNew || isDirty));

  const showStatusMessage = useCallback((message: string) => {
    setStatusMessage(message);
    if (statusTimerRef.current) {
      clearTimeout(statusTimerRef.current);
    }
    statusTimerRef.current = setTimeout(() => setStatusMessage(null), 2400);
  }, []);

  const bringToFront = useCallback((id: string) => {
    topZRef.current += 1;
    const nextZ = topZRef.current;
    setZOrder((prev) => ({ ...prev, [id]: nextZ }));
  }, []);

  const applyLoadedStickers = useCallback(
    (list: CanvasSticker[]) => {
      const selected =
        (initialStickerId
          ? list.find((item) => item.id === initialStickerId)
          : undefined) ??
        list[0] ??
        null;
      const initialZ: Record<string, number> = {};
      list.forEach((s, i) => {
        initialZ[s.id] = 10 + i;
      });
      if (selected) {
        topZRef.current = 21 + list.length;
        initialZ[selected.id] = topZRef.current;
      } else {
        topZRef.current = 20 + list.length;
      }
      setZOrder(initialZ);
      setSavedStickers(list);
      setActiveDraft(selected ? toEditableCopy(selected) : null);
      setIsNew(false);
      setIsDirty(false);
      setLoadError(null);
    },
    [initialStickerId]
  );

  useEffect(() => {
    const controller = new AbortController();
    requestStickers(controller.signal)
      .then((result) => {
        if (controller.signal.aborted) return;
        if (result.stickers) {
          setArchiveEntries(result.entries ?? EMPTY_ARCHIVE_ENTRIES);
          applyLoadedStickers(result.stickers);
        } else {
          setLoadError(result.error || "Could not load stickers.");
        }
      })
      .catch((err: unknown) => {
        if (err instanceof Error && err.name === "AbortError") return;
        setLoadError("Network error while loading stickers.");
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      });
    return () => controller.abort();
  }, [applyLoadedStickers]);

  const handleRetryLoad = async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const result = await requestStickers();
      if (result.stickers) {
        setArchiveEntries(result.entries ?? EMPTY_ARCHIVE_ENTRIES);
        applyLoadedStickers(result.stickers);
      } else {
        setLoadError(result.error || "Could not load stickers.");
      }
    } catch {
      setLoadError("Network error while loading stickers.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    return () => {
      if (statusTimerRef.current) {
        clearTimeout(statusTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!hasUnsavedChanges) return;
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [hasUnsavedChanges]);

  useEffect(() => {
    if (!pendingAction) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !deleting) {
        setPendingAction(null);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [deleting, pendingAction]);

  const applySelectSticker = useCallback(
    (id: string) => {
      const target = savedStickers.find((item) => item.id === id);
      if (!target) return;
      setActiveDraft(toEditableCopy(target));
      setIsNew(false);
      setIsDirty(false);
      setEditorError(null);
      setStatusMessage(null);
      bringToFront(target.id);
    },
    [bringToFront, savedStickers]
  );

  const applyAddNewSticker = useCallback(() => {
    const draft = createDraftSticker(savedStickers.length);
    setActiveDraft(draft);
    setIsNew(true);
    setIsDirty(false);
    setEditorError(null);
    setStatusMessage(null);
    bringToFront(draft.id);
  }, [bringToFront, savedStickers.length]);

  const requestSelectSticker = (id: string) => {
    if (id === activeDraft?.id) {
      bringToFront(id);
      return;
    }
    if (hasUnsavedChanges) {
      setPendingAction({ type: "select", id });
      return;
    }
    applySelectSticker(id);
  };

  const requestAddNewSticker = () => {
    if (hasUnsavedChanges) {
      setPendingAction({ type: "new" });
      return;
    }
    applyAddNewSticker();
  };

  const requestLeaveEditor = () => {
    if (hasUnsavedChanges) {
      setPendingAction({ type: "leave" });
      return;
    }
    router.push("/");
  };

  const requestOpenLinkedEntry = (link: StickerLink) => {
    if (hasUnsavedChanges) {
      setPendingAction({ type: "open-project", link });
      return;
    }
    router.push(getArchiveEntryHref(link));
  };

  const requestOpenArsip = () => {
    if (hasUnsavedChanges) {
      setPendingAction({ type: "open-arsip" });
      return;
    }
    router.push("/arsip");
  };

  const handleDeleteSticker = async () => {
    if (!activeDraft || deleting) return;

    if (isNew) {
      setPendingAction(null);
      setActiveDraft(savedStickers[0] ? toEditableCopy(savedStickers[0]) : null);
      setIsNew(false);
      setIsDirty(false);
      setEditorError(null);
      return;
    }

    const deletedIndex = savedStickers.findIndex(
      (item) => item.id === activeDraft.id
    );
    const nextStickers = savedStickers
      .filter((item) => item.id !== activeDraft.id)
      .map((item, i) => ({
        ...item,
        index: String(i + 1).padStart(2, "0"),
      }));

    setDeleting(true);
    setEditorError(null);

    try {
      const res = await fetch("/api/admin/stickers", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ stickers: nextStickers }),
      });
      const payload = (await res.json()) as {
        ok?: boolean;
        stickers?: CanvasSticker[];
        error?: string;
      };

      if (!res.ok || !payload.stickers) {
        setPendingAction(null);
        setEditorError(payload.error || "Failed to delete sticker.");
        return;
      }

      const persisted = payload.stickers;
      const nextSelected =
        persisted.length > 0
          ? persisted[Math.min(Math.max(deletedIndex, 0), persisted.length - 1)]
          : null;

      setSavedStickers(persisted);
      setActiveDraft(nextSelected ? toEditableCopy(nextSelected) : null);
      setIsNew(false);
      setIsDirty(false);
      setEditorError(null);
      setPendingAction(null);
      showStatusMessage("Deleted");
      router.refresh();
    } catch {
      setPendingAction(null);
      setEditorError("Network error while deleting sticker.");
    } finally {
      setDeleting(false);
    }
  };

  const handleConfirmAction = () => {
    if (!pendingAction) return;
    if (pendingAction.type === "delete") {
      void handleDeleteSticker();
      return;
    }

    const action = pendingAction;
    setPendingAction(null);

    if (action.type === "select") {
      applySelectSticker(action.id);
    } else if (action.type === "new") {
      applyAddNewSticker();
    } else if (action.type === "open-project") {
      router.push(getArchiveEntryHref(action.link));
    } else if (action.type === "open-arsip") {
      router.push("/arsip");
    } else if (action.type === "leave") {
      router.push("/");
    }
  };

  const updateDraft = (patch: Partial<CanvasSticker>) => {
    setActiveDraft((prev) => (prev ? { ...prev, ...patch } : prev));
    setIsDirty(true);
    setEditorError(null);
    setStatusMessage(null);
  };

  const handleSvgUpload = async (file: File) => {
    const isSvgFile =
      file.name.toLowerCase().endsWith(".svg") ||
      file.type === "image/svg+xml";
    if (!isSvgFile) {
      setEditorError("Select an .svg file.");
      return;
    }

    setEditorError(null);
    setStatusMessage(null);
    setUploading(true);
    try {
      const data = new FormData();
      data.append("file", file);

      const res = await fetch("/api/admin/upload", {
        method: "POST",
        body: data,
      });
      const payload = (await res.json()) as { url?: string; error?: string };

      if (!res.ok || !payload.url) {
        setEditorError(payload.error || "Failed to upload SVG file.");
        return;
      }

      setActiveDraft((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          shape: "cutout",
          dieCutBorder: true,
          imageUrl: payload.url,
          title: prev.title.trim()
            ? prev.title
            : formatTitleFromFilename(file.name),
        };
      });
      setIsDirty(true);
    } catch {
      setEditorError("Network error while uploading SVG file.");
    } finally {
      setUploading(false);
    }
  };

  const handleDragCommit = (id: string, deltaX: number, deltaY: number) => {
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) return;

    const deltaLeft = (deltaX / rect.width) * 100;
    const deltaTop = (deltaY / rect.height) * 100;

    if (activeDraft && id === activeDraft.id) {
      setActiveDraft({
        ...activeDraft,
        leftPercent: clampPercent(activeDraft.leftPercent + deltaLeft),
        topPercent: clampPercent(activeDraft.topPercent + deltaTop),
      });
      setIsDirty(true);
      setStatusMessage(null);
      return;
    }

    const draggedSaved = savedStickers.find((item) => item.id === id);
    if (!draggedSaved) return;

    const updatedSaved: CanvasSticker = {
      ...draggedSaved,
      leftPercent: clampPercent(draggedSaved.leftPercent + deltaLeft),
      topPercent: clampPercent(draggedSaved.topPercent + deltaTop),
    };

    if (!hasUnsavedChanges) {
      setActiveDraft(toEditableCopy(updatedSaved));
      setIsNew(false);
      setIsDirty(true);
      setEditorError(null);
      setStatusMessage(null);
      bringToFront(updatedSaved.id);
    } else {
      setSavedStickers((prev) =>
        prev.map((item) => (item.id === id ? updatedSaved : item))
      );
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeDraft || saving || uploading) return;

    const trimmedTitle = activeDraft.title.trim();
    const trimmedYear = activeDraft.year.trim();

    if (!trimmedTitle) {
      setEditorError("Enter a title before saving.");
      return;
    }
    if (!trimmedYear) {
      setEditorError("Enter a year before saving.");
      return;
    }
    if ((isNew || activeDraft.shape === "cutout") && !activeDraft.imageUrl) {
      setEditorError("Upload an SVG file before saving.");
      return;
    }

    setEditorError(null);
    setSaving(true);

    const finalId = isNew
      ? buildUniqueSlug(trimmedTitle, savedStickers)
      : activeDraft.id;

    const isCutout = activeDraft.shape === "cutout";
    const committedSticker: CanvasSticker = {
      ...activeDraft,
      id: finalId,
      title: trimmedTitle,
      year: trimmedYear,
      width: getInitialStickerWidth(activeDraft),
      whiteOutline: isCutout ? Boolean(activeDraft.whiteOutline) : undefined,
      whiteOutlineWidth: isCutout
        ? activeDraft.whiteOutline
          ? activeDraft.whiteOutlineWidth ?? DEFAULT_WHITE_OUTLINE_WIDTH
          : activeDraft.whiteOutlineWidth
        : undefined,
    };

    const nextStickers = isNew
      ? [...savedStickers, committedSticker]
      : savedStickers.map((item) =>
          item.id === activeDraft.id ? committedSticker : item
        );

    try {
      const res = await fetch("/api/admin/stickers", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ stickers: nextStickers }),
      });
      const payload = (await res.json()) as {
        ok?: boolean;
        stickers?: CanvasSticker[];
        error?: string;
      };

      if (!res.ok || !payload.stickers) {
        setEditorError(payload.error || "Failed to save stickers.");
        return;
      }

      const persisted = payload.stickers;
      const savedCopy =
        persisted.find((item) => item.id === finalId) ?? committedSticker;

      if (isNew) {
        setZOrder((prev) => ({
          ...prev,
          [finalId]: prev[activeDraft.id] ?? topZRef.current + 1,
        }));
      }

      setSavedStickers(persisted);
      setActiveDraft(toEditableCopy(savedCopy));
      setIsNew(false);
      setIsDirty(false);
      showStatusMessage("Saved");
      router.refresh();
    } catch {
      setEditorError("Network error while saving stickers.");
    } finally {
      setSaving(false);
    }
  };

  const displayedStickers: CanvasSticker[] = (() => {
    if (!activeDraft) return savedStickers;
    if (isNew) return [...savedStickers, activeDraft];
    return savedStickers.map((item) =>
      item.id === activeDraft.id ? activeDraft : item
    );
  })();

  const confirmTargetTitle =
    pendingAction?.type === "select"
      ? savedStickers.find((s) => s.id === pendingAction.id)?.title
      : undefined;

  const activeDraftName = activeDraft?.title.trim() || "Untitled sticker";

  const activeLinkedEntry = activeDraft?.linkedEntry;
  const activeLinkExists = Boolean(
    activeLinkedEntry &&
      archiveEntries[activeLinkedEntry.section].some(
        (entry) => entry.id === activeLinkedEntry.id
      )
  );
  const hasMissingLinkedEntry = Boolean(activeLinkedEntry && !activeLinkExists);
  const linkedSelectValue =
    activeLinkedEntry && activeLinkExists
      ? serializeLink(activeLinkedEntry)
      : "";

  return (
    <div className="min-h-[100dvh] md:h-[100dvh] w-full flex flex-col md:flex-row md:overflow-hidden bg-[#FFFDF9] text-[#1B1917]">
      {/* Utilitarian Sidebar (aligned with /arsip) */}
      <aside className="w-full md:w-[300px] lg:w-[320px] shrink-0 md:h-full bg-gradient-to-b from-[#F7F3EC] via-[#F4EFE5] to-[#EFE8DA] border-b md:border-b-0 md:border-r border-[#1B1917]/10 flex flex-col z-30">
        <div className="px-5 pt-5 pb-4 border-b border-[#1B1917]/10">
          <h1 className="font-display text-xl font-medium tracking-tight text-[#1B1917] leading-snug">
            Sticker Editor
          </h1>
        </div>

        <div className="flex-1 md:overflow-y-auto px-5 py-5 space-y-5">
          {/* 1. Add New Sticker */}
          <button
            type="button"
            onClick={requestAddNewSticker}
            disabled={loading || deleting}
            className="w-full min-h-[44px] px-4 rounded-[8px] border border-[#1B1917]/20 hover:border-[#1B1917] bg-[#FFFDF9] text-[14px] font-medium text-[#1B1917] transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
          >
            Add New Sticker
          </button>

          {loading ? (
            <div className="pt-4 border-t border-[#1B1917]/10">
              <p className="text-[14px] text-[#57534E]">Loading stickers...</p>
            </div>
          ) : loadError ? (
            <div className="pt-4 border-t border-[#1B1917]/10 space-y-3">
              <p role="alert" className="text-[14px] text-[#9A2E18]">
                {loadError}
              </p>
              <button
                type="button"
                onClick={handleRetryLoad}
                className="min-h-[44px] px-4 rounded-[8px] border border-[#1B1917]/20 hover:border-[#1B1917] bg-[#FFFDF9] text-[14px] font-medium text-[#1B1917] transition-colors cursor-pointer"
              >
                Retry
              </button>
            </div>
          ) : activeDraft ? (
            <form
              onSubmit={handleSave}
              className="pt-5 border-t border-[#1B1917]/10 space-y-4"
            >
              {/* 2. Add SVG */}
              <div className="space-y-1.5">
                <label className="min-h-[44px] w-full px-4 rounded-[8px] border border-[#1B1917]/20 hover:border-[#1B1917] bg-[#FFFDF9] text-[14px] font-medium text-[#1B1917] inline-flex items-center justify-center transition-colors cursor-pointer">
                  <input
                    type="file"
                    accept=".svg,image/svg+xml"
                    disabled={uploading}
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      e.target.value = "";
                      if (!file) return;
                      void handleSvgUpload(file);
                    }}
                    className="sr-only"
                  />
                  {uploading
                    ? "Uploading SVG..."
                    : activeDraft.imageUrl
                      ? "Replace SVG"
                      : "Add SVG"}
                </label>
                {activeDraft.imageUrl && (
                  <p className="text-[13px] text-[#57534E] truncate">
                    {getFilenameFromUrl(activeDraft.imageUrl)}
                  </p>
                )}
              </div>

              {/* 3. Title */}
              <div className="space-y-1.5">
                <label
                  htmlFor="sticker-title"
                  className="block text-[13px] font-medium text-[#57534E]"
                >
                  Title
                </label>
                <input
                  id="sticker-title"
                  type="text"
                  placeholder="Project title"
                  value={activeDraft.title}
                  onChange={(e) => updateDraft({ title: e.target.value })}
                  className="w-full min-h-[44px] rounded-[8px] border border-[#1B1917]/20 focus:border-[#1B1917] bg-[#FFFDF9] px-3.5 text-[14px] text-[#1B1917] placeholder:text-[#57534E]/70"
                />
              </div>

              {/* 4. Category and Year */}
              <div className="grid grid-cols-2 gap-2.5">
                <div className="space-y-1.5">
                  <label
                    htmlFor="sticker-category"
                    className="block text-[13px] font-medium text-[#57534E]"
                  >
                    Category
                  </label>
                  <select
                    id="sticker-category"
                    value={activeDraft.category}
                    onChange={(e) =>
                      updateDraft({
                        category: e.target.value as ProjectCategory,
                      })
                    }
                    className="w-full min-h-[44px] rounded-[8px] border border-[#1B1917]/20 focus:border-[#1B1917] bg-[#FFFDF9] px-3 text-[14px] text-[#1B1917]"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="sticker-year"
                    className="block text-[13px] font-medium text-[#57534E]"
                  >
                    Year
                  </label>
                  <input
                    id="sticker-year"
                    type="text"
                    inputMode="numeric"
                    placeholder="2026"
                    value={activeDraft.year}
                    onChange={(e) => updateDraft({ year: e.target.value })}
                    className="w-full min-h-[44px] rounded-[8px] border border-[#1B1917]/20 focus:border-[#1B1917] bg-[#FFFDF9] px-3.5 text-[14px] text-[#1B1917] placeholder:text-[#57534E]/70 tabular-nums"
                  />
                </div>
              </div>

              {/* 4b. Linked Archive Entry */}
              <div className="space-y-1.5">
                <label
                  htmlFor="sticker-linked-entry"
                  className="block text-[13px] font-medium text-[#57534E]"
                >
                  Linked Entry
                </label>
                <select
                  id="sticker-linked-entry"
                  value={linkedSelectValue}
                  onChange={(e) =>
                    updateDraft({ linkedEntry: parseLink(e.target.value) })
                  }
                  className="w-full min-h-[44px] rounded-none border border-[#1B1917]/20 focus:border-[#1B1917] bg-[#FFFDF9] px-3 text-[14px] text-[#1B1917]"
                >
                  <option value="">None (Desk sticker only)</option>
                  {archiveEntries.works.length > 0 && (
                    <optgroup label="Works">
                      {archiveEntries.works.map((entry) => (
                        <option
                          key={`works::${entry.id}`}
                          value={`works::${entry.id}`}
                        >
                          {entry.label} ({entry.meta})
                        </option>
                      ))}
                    </optgroup>
                  )}
                  {archiveEntries.experience.length > 0 && (
                    <optgroup label="Experience">
                      {archiveEntries.experience.map((entry) => (
                        <option
                          key={`experience::${entry.id}`}
                          value={`experience::${entry.id}`}
                        >
                          {entry.label}
                          {entry.meta ? ` — ${entry.meta}` : ""}
                        </option>
                      ))}
                    </optgroup>
                  )}
                  {archiveEntries.community.length > 0 && (
                    <optgroup label="Community">
                      {archiveEntries.community.map((entry) => (
                        <option
                          key={`community::${entry.id}`}
                          value={`community::${entry.id}`}
                        >
                          {entry.label}
                          {entry.meta ? ` — ${entry.meta}` : ""}
                        </option>
                      ))}
                    </optgroup>
                  )}
                </select>
                {hasMissingLinkedEntry && (
                  <p className="text-[12px] text-[#57534E]">
                    Previously linked entry was removed from archive.
                  </p>
                )}
              </div>

              {/* 5. Size Adjustment Slider */}
              <div className="space-y-2">
                <div className="flex items-center justify-between text-[13px]">
                  <label
                    htmlFor="sticker-size"
                    className="font-medium text-[#57534E]"
                  >
                    Size
                  </label>
                  <span className="font-medium text-[#1B1917] tabular-nums">
                    {activeDraft.width ?? 220}px
                  </span>
                </div>
                <input
                  id="sticker-size"
                  type="range"
                  min={64}
                  max={420}
                  step={4}
                  value={activeDraft.width ?? 220}
                  onChange={(e) =>
                    updateDraft({ width: Number(e.target.value) })
                  }
                  className="w-full accent-[#B83B22] cursor-pointer"
                />
              </div>

              {/* 6. White Outline Toggle & Thickness Slider */}
              {(isNew || activeDraft.shape === "cutout") && (
                <div className="rounded-none border border-[#1B1917]/20 bg-[#FFFDF9] p-3 space-y-3">
                  <div className="flex items-center justify-between gap-3">
                    <label
                      htmlFor="sticker-white-outline"
                      className="text-[13px] font-medium text-[#57534E] cursor-pointer select-none"
                    >
                      White Outline
                    </label>
                    <button
                      id="sticker-white-outline"
                      type="button"
                      role="switch"
                      aria-checked={Boolean(activeDraft.whiteOutline)}
                      onClick={() =>
                        updateDraft({
                          whiteOutline: !activeDraft.whiteOutline,
                          whiteOutlineWidth:
                            activeDraft.whiteOutlineWidth ??
                            DEFAULT_WHITE_OUTLINE_WIDTH,
                        })
                      }
                      className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-none border transition-colors cursor-pointer ${
                        activeDraft.whiteOutline
                          ? "bg-[#B83B22] border-[#B83B22]"
                          : "bg-[#EFE8DA] border-[#1B1917]/25"
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className={`inline-block h-4 w-4 rounded-none bg-[#FFFDF9] border border-[#1B1917]/20 transition-transform ${
                          activeDraft.whiteOutline
                            ? "translate-x-[24px]"
                            : "translate-x-[2px]"
                        }`}
                      />
                    </button>
                  </div>

                  {activeDraft.whiteOutline && (
                    <div className="pt-3 border-t border-[#1B1917]/10 space-y-2">
                      <div className="flex items-center justify-between text-[13px]">
                        <label
                          htmlFor="sticker-outline-thickness"
                          className="font-medium text-[#57534E]"
                        >
                          Outline Thickness
                        </label>
                        <span className="font-medium text-[#1B1917] tabular-nums">
                          {activeDraft.whiteOutlineWidth ??
                            DEFAULT_WHITE_OUTLINE_WIDTH}
                          px
                        </span>
                      </div>
                      <input
                        id="sticker-outline-thickness"
                        type="range"
                        min={MIN_WHITE_OUTLINE_WIDTH}
                        max={MAX_WHITE_OUTLINE_WIDTH}
                        step={1}
                        value={
                          activeDraft.whiteOutlineWidth ??
                          DEFAULT_WHITE_OUTLINE_WIDTH
                        }
                        onChange={(e) =>
                          updateDraft({
                            whiteOutlineWidth: Number(e.target.value),
                          })
                        }
                        className="desk-zoom-slider w-full cursor-pointer"
                      />
                    </div>
                  )}
                </div>
              )}

              {/* 7. Save & Delete Actions */}
              <div className="space-y-2.5 pt-1">
                {editorError && (
                  <p role="alert" className="text-[13px] text-[#9A2E18]">
                    {editorError}
                  </p>
                )}
                {!editorError && statusMessage && (
                  <p role="status" className="text-[13px] text-[#57534E]">
                    {statusMessage}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={saving || uploading || deleting || !hasUnsavedChanges}
                  className="w-full min-h-[44px] px-4 rounded-[8px] bg-[#B83B22] hover:bg-[#9A2E18] disabled:opacity-45 disabled:cursor-not-allowed text-[#FFFDF9] text-[14px] font-medium transition-colors cursor-pointer"
                >
                  {saving ? "Saving..." : "Save"}
                </button>

                {!isNew && activeLinkedEntry && activeLinkExists && (
                  <button
                    type="button"
                    onClick={() => requestOpenLinkedEntry(activeLinkedEntry)}
                    disabled={saving || uploading || deleting}
                    className="w-full min-h-[44px] px-4 rounded-none border border-[#1B1917]/20 hover:border-[#1B1917] bg-[#FFFDF9] text-[#1B1917] text-[14px] font-medium transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                  >
                    Open Linked Entry
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setPendingAction({ type: "delete" })}
                  disabled={saving || uploading || deleting}
                  className="w-full min-h-[44px] px-4 rounded-[8px] border border-[#9A2E18]/30 hover:border-[#9A2E18] bg-[#FFFDF9] text-[#9A2E18] text-[14px] font-medium transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                >
                  {isNew ? "Discard Draft" : "Delete Sticker"}
                </button>
              </div>
            </form>
          ) : (
            <div className="pt-4 border-t border-[#1B1917]/10 space-y-2">
              {editorError && (
                <p role="alert" className="text-[13px] text-[#9A2E18]">
                  {editorError}
                </p>
              )}
              {!editorError && statusMessage && (
                <p role="status" className="text-[13px] text-[#57534E]">
                  {statusMessage}
                </p>
              )}
              <p className="text-[14px] text-[#57534E]">
                No stickers yet. Select Add New Sticker to create one.
              </p>
            </div>
          )}
        </div>

        {/* Bottom Site Destination Link (matching /arsip) */}
        <div className="shrink-0 border-t border-[#1B1917]/10 py-2 px-0 space-y-0.5">
          <button
            type="button"
            onClick={requestLeaveEditor}
            className="min-h-[44px] w-full px-5 rounded-none flex items-center gap-2.5 text-[14px] text-[#1B1917] hover:bg-[#1B1917]/[0.045] transition-colors cursor-pointer focus-visible:outline-offset-[-2px]"
          >
            <Desktop size={17} color="#B83B22" trigger="parent" />
            <span className="truncate min-w-0">Studio Desk</span>
          </button>
          <button
            type="button"
            onClick={requestOpenArsip}
            className="min-h-[44px] w-full px-5 rounded-none flex items-center gap-2.5 text-[14px] text-[#1B1917] hover:bg-[#1B1917]/[0.045] transition-colors cursor-pointer focus-visible:outline-offset-[-2px]"
          >
            <FolderOpen size={17} color="#B83B22" trigger="parent" />
            <span className="truncate min-w-0">Arsip</span>
          </button>
        </div>
      </aside>

      {/* Interactive Drafting Desk */}
      <main
        ref={canvasRef}
        className="flex-1 min-h-[540px] md:h-full relative overflow-hidden desk-surface select-none"
      >
        {displayedStickers.length === 0 && !loading ? (
          <div className="absolute inset-0 flex items-center justify-center p-6">
            <button
              type="button"
              onClick={requestAddNewSticker}
              className="min-h-[44px] px-4 rounded-[8px] border border-[#1B1917]/20 hover:border-[#1B1917] bg-[#FFFDF9] text-[14px] font-medium text-[#1B1917] transition-colors cursor-pointer"
            >
              Add New Sticker
            </button>
          </div>
        ) : (
          displayedStickers.map((sticker) => (
            <StickerItem
              key={`${sticker.id}-${sticker.leftPercent}-${sticker.topPercent}`}
              sticker={sticker}
              constraintsRef={canvasRef}
              zIndex={zOrder[sticker.id] ?? 10}
              isHighlighted={activeDraft?.id === sticker.id}
              actionLabel="select in editor"
              onBringToFront={bringToFront}
              onOpen={(item) => requestSelectSticker(item.id)}
              onDragCommit={handleDragCommit}
            />
          ))
        )}
      </main>

      {/* Confirmation Dialog */}
      {pendingAction && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-5">
          <div
            className="fixed inset-0 bg-[#1B1917]/25"
            aria-hidden="true"
            onClick={() => {
              if (!deleting) setPendingAction(null);
            }}
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="unsaved-confirm-title"
            className="relative z-10 w-full max-w-sm rounded-[8px] border border-[#1B1917]/15 bg-[#FFFDF9] p-6 space-y-5"
          >
            <h2
              id="unsaved-confirm-title"
              className="font-display text-lg font-medium tracking-tight text-[#1B1917] leading-snug"
            >
              {pendingAction.type === "delete"
                ? isNew
                  ? `Discard "${activeDraftName}"?`
                  : `Delete "${activeDraftName}" from the desk?`
                : pendingAction.type === "open-project"
                  ? "Discard unsaved changes and open linked entry?"
                  : pendingAction.type === "leave" ||
                      pendingAction.type === "open-arsip"
                    ? "Discard unsaved changes and leave?"
                    : pendingAction.type === "new"
                      ? "Discard unsaved changes and create a new sticker?"
                      : confirmTargetTitle
                        ? `Discard unsaved changes and switch to ${confirmTargetTitle}?`
                        : "Discard unsaved changes and switch sticker?"}
            </h2>

            {pendingAction.type === "delete" && !isNew && (
              <p className="text-[13px] text-[#57534E]">
                Archive entries will remain intact.
              </p>
            )}

            <div className="flex flex-wrap items-center justify-end gap-2.5">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setPendingAction(null)}
                className="min-h-[44px] px-4 rounded-[8px] border border-[#1B1917]/20 hover:border-[#1B1917] bg-[#FFFDF9] text-[14px] font-medium text-[#1B1917] transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
              >
                {pendingAction.type === "delete" ? "Cancel" : "Keep Editing"}
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleConfirmAction}
                className="min-h-[44px] px-4 rounded-[8px] bg-[#B83B22] hover:bg-[#9A2E18] text-[#FFFDF9] text-[14px] font-medium transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
              >
                {pendingAction.type === "delete"
                  ? deleting
                    ? "Deleting..."
                    : isNew
                      ? "Discard"
                      : "Delete"
                  : pendingAction.type === "open-project"
                    ? "Discard & Open"
                    : pendingAction.type === "leave" ||
                        pendingAction.type === "open-arsip"
                      ? "Discard & Leave"
                      : "Discard & Switch"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function DeskAuthoringEditorPage() {
  return (
    <Suspense fallback={<div className="min-h-[100dvh] bg-[#FFFDF9]" />}>
      <DeskAuthoringEditorContent />
    </Suspense>
  );
}
