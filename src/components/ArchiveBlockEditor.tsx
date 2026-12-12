"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  Bold,
  Eye,
  Heading,
  Image as ImageIcon,
  Images,
  Italic,
  Link as LinkIcon,
  List,
  Pencil,
  PlusSquare,
  Quote,
  Save,
  Trash,
  Type,
  Upload,
} from "kubai-icons-react/duotone";
import {
  PROJECT_CATEGORIES,
  type CanvasSticker,
  type ExperienceEntry,
  type ProjectCategory,
} from "@/data/portfolio";
import {
  FOCAL_POINT_OPTIONS,
  GRID_ASPECT_OPTIONS,
  IMAGE_ASPECT_OPTIONS,
  createBlock,
  getAspectFrameClass,
  getFocalPointClass,
  type ArchiveBlock,
  type GridAspectPreset,
  type ImageAspectPreset,
  type ImageFocalPoint,
  type ImageSlot,
  type WorkArchivePage,
} from "@/lib/archiveBlocks";
import ArchiveBlockRenderer from "./ArchiveBlockRenderer";

export type EditableEntry =
  | { section: "works"; entry: CanvasSticker }
  | { section: "experience" | "community"; entry: ExperienceEntry };

interface ArchiveBlockEditorProps {
  target: EditableEntry;
  initialBlocks: ArchiveBlock[];
  onSaved: (result: {
    entry: CanvasSticker | ExperienceEntry;
    page: WorkArchivePage;
  }) => void;
  onDelete: () => Promise<void> | void;
  onClose: () => void;
  onDirtyChange?: (dirty: boolean) => void;
}

const WORK_CATEGORIES: readonly ProjectCategory[] = PROJECT_CATEGORIES;

const BLOCK_TYPE_LABELS: Record<ArchiveBlock["type"], string> = {
  heading: "Heading",
  paragraph: "Paragraph",
  list: "Bullet List",
  quote: "Quote",
  image: "Single Image",
  "image-grid": "2-Col Images",
  divider: "Divider",
};

function MoveUpIcon() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M8 12.5V3.5M8 3.5L4 7.5M8 3.5L12 7.5"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function MoveDownIcon() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M8 3.5V12.5M8 12.5L4 8.5M8 12.5L12 8.5"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function splitLines(raw: string): string[] {
  return raw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
}

function splitCommaList(raw: string): string[] {
  return raw
    .split(",")
    .map((item) => item.trim())
    .filter((item) => item.length > 0);
}

interface ImageDropControlProps {
  entryId: string;
  url: string;
  aspect: ImageAspectPreset;
  focalPoint?: ImageFocalPoint;
  alt: string;
  caption?: string;
  uploading: boolean;
  onUploadingChange: (busy: boolean) => void;
  onError: (msg: string | null) => void;
  onChange: (patch: Partial<ImageSlot>) => void;
}

function ImageDropControl({
  entryId,
  url,
  aspect,
  focalPoint = "center",
  alt,
  caption = "",
  uploading,
  onUploadingChange,
  onError,
  onChange,
}: ImageDropControlProps) {
  const [isDraggingOver, setIsDraggingOver] = useState(false);

  const uploadFile = async (file: File) => {
    onError(null);
    onUploadingChange(true);
    try {
      const formData = new FormData();
      formData.append("entryId", entryId);
      formData.append("file", file);

      const res = await fetch("/api/admin/arsip/upload", {
        method: "POST",
        body: formData,
      });
      const payload = (await res.json()) as { url?: string; error?: string };

      if (!res.ok || !payload.url) {
        onError(payload.error || "Failed to upload image.");
        return;
      }

      onChange({
        url: payload.url,
        alt: alt.trim() ? alt : file.name.replace(/\.[^/.]+$/, ""),
      });
    } catch {
      onError("Network error while uploading image.");
    } finally {
      onUploadingChange(false);
    }
  };

  const aspectClass = getAspectFrameClass(aspect);
  const hasUrl = url.trim().length > 0;

  return (
    <div className="space-y-3">
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDraggingOver(true);
        }}
        onDragLeave={() => setIsDraggingOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDraggingOver(false);
          const file = e.dataTransfer.files?.[0];
          if (file) void uploadFile(file);
        }}
        className={`relative rounded-[10px] border transition-colors overflow-hidden ${
          isDraggingOver
            ? "border-[#B83B22] bg-[#FDE7D4]/40"
            : "border-[#1B1917]/15 bg-[#F4F0E8]/55"
        }`}
      >
        {hasUrl ? (
          aspect === "natural" ? (
            <div className="w-full flex items-center justify-center bg-[#F4F0E8]/60">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={url}
                alt={alt}
                className="w-full max-h-[340px] object-contain block"
              />
            </div>
          ) : (
            <div className={`w-full ${aspectClass} overflow-hidden`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={url}
                alt={alt}
                className={`w-full h-full object-cover ${getFocalPointClass(focalPoint)} block`}
              />
            </div>
          )
        ) : (
          <div
            className={`w-full ${aspectClass || "min-h-[140px]"} flex flex-col items-center justify-center p-5 text-center gap-1.5`}
          >
            <Upload size={20} color="#57534E" trigger="parent" />
            <p className="text-xs font-medium text-[#1B1917]">
              Drop an image here or use Upload below
            </p>
            <p className="text-[11px] text-[#57534E]">
              PNG, JPG, WebP, or SVG (max 15 MB)
            </p>
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <label className="min-h-[38px] px-3 rounded-[8px] border border-[#1B1917]/20 hover:border-[#1B1917] bg-[#F4F0E8]/70 hover:bg-[#F4F0E8] text-xs font-medium text-[#1B1917] inline-flex items-center gap-1.5 cursor-pointer transition-colors">
          <Upload size={14} color="#1B1917" trigger="parent" />
          <span>{uploading ? "Uploading..." : "Upload Image"}</span>
          <input
            type="file"
            accept=".png,.jpg,.jpeg,.webp,.svg,image/png,image/jpeg,image/webp,image/svg+xml"
            disabled={uploading}
            onChange={(e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (file) void uploadFile(file);
            }}
            className="sr-only"
          />
        </label>

        <input
          type="text"
          value={url}
          onChange={(e) => onChange({ url: e.target.value })}
          placeholder="/archive/... or https://..."
          aria-label="Image URL"
          className="flex-1 min-w-[160px] min-h-[38px] px-3 rounded-[8px] border border-[#1B1917]/20 bg-[#FFFDF9] text-xs text-[#1B1917] placeholder:text-[#57534E]/60"
        />
      </div>

      {aspect !== "natural" && (
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-mono uppercase tracking-wider text-[#57534E] mr-1">
            Crop Focus
          </span>
          {FOCAL_POINT_OPTIONS.map((opt) => {
            const active = focalPoint === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => onChange({ focalPoint: opt.value })}
                className={`px-2.5 py-1 rounded-[6px] text-xs font-medium border transition-colors cursor-pointer ${
                  active
                    ? "bg-[#1B1917] border-[#1B1917] text-[#FFFDF9]"
                    : "bg-[#FFFDF9] border-[#1B1917]/15 hover:border-[#1B1917] text-[#1B1917]"
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <input
          type="text"
          value={alt}
          onChange={(e) => onChange({ alt: e.target.value })}
          placeholder="Alt text (describes image)"
          aria-label="Image alt text"
          className="min-h-[38px] px-3 rounded-[8px] border border-[#1B1917]/15 bg-[#FFFDF9] text-xs text-[#1B1917] placeholder:text-[#57534E]/60"
        />
        <input
          type="text"
          value={caption}
          onChange={(e) => onChange({ caption: e.target.value })}
          placeholder="Optional caption"
          aria-label="Image caption"
          className="min-h-[38px] px-3 rounded-[8px] border border-[#1B1917]/15 bg-[#FFFDF9] text-xs text-[#1B1917] placeholder:text-[#57534E]/60"
        />
      </div>
    </div>
  );
}

export default function ArchiveBlockEditor({
  target,
  initialBlocks,
  onSaved,
  onDelete,
  onClose,
  onDirtyChange,
}: ArchiveBlockEditorProps) {
  const isWork = target.section === "works";
  const entryId = target.entry.id;

  // Work metadata fields
  const [workTitle, setWorkTitle] = useState(
    isWork ? target.entry.title : ""
  );
  const [workSubtitle, setWorkSubtitle] = useState(
    isWork ? (target.entry.subtitle ?? "") : ""
  );
  const [workCategory, setWorkCategory] = useState<ProjectCategory>(
    isWork ? target.entry.category : "Branding"
  );
  const [workYear, setWorkYear] = useState(isWork ? target.entry.year : "");
  const [workRole, setWorkRole] = useState(isWork ? target.entry.role : "");
  const [workSummary, setWorkSummary] = useState(
    isWork ? target.entry.summary : ""
  );
  const [workDeliverablesText, setWorkDeliverablesText] = useState(
    isWork ? target.entry.deliverables.join("\n") : ""
  );
  const [workToolsText, setWorkToolsText] = useState(
    isWork ? target.entry.tools.join(", ") : ""
  );
  const [workExternalUrl, setWorkExternalUrl] = useState(
    isWork ? (target.entry.externalUrl ?? "") : ""
  );

  // Experience / Community metadata fields
  const [expRole, setExpRole] = useState(!isWork ? target.entry.role : "");
  const [expOrg, setExpOrg] = useState(
    !isWork ? target.entry.organization : ""
  );
  const [expPeriod, setExpPeriod] = useState(!isWork ? target.entry.period : "");
  const [expLocation, setExpLocation] = useState(
    !isWork ? (target.entry.location ?? "") : ""
  );
  const [expSummary, setExpSummary] = useState(
    !isWork ? target.entry.summary : ""
  );
  const [expBulletsText, setExpBulletsText] = useState(
    !isWork ? (target.entry.bullets ?? []).join("\n") : ""
  );

  const [blocks, setBlocks] = useState<ArchiveBlock[]>(initialBlocks);
  const [mode, setMode] = useState<"edit" | "preview">("edit");
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [uploadingCount, setUploadingCount] = useState(0);
  const [saveFeedback, setSaveFeedback] = useState<"idle" | "saved">("idle");
  const [error, setError] = useState<string | null>(null);

  const paragraphRefs = useRef<Record<string, HTMLTextAreaElement | null>>({});

  const markDirty = useCallback(
    (nextDirty: boolean) => {
      setDirty(nextDirty);
      onDirtyChange?.(nextDirty);
      if (nextDirty) {
        setSaveFeedback("idle");
      }
    },
    [onDirtyChange]
  );

  const updateBlocks = useCallback(
    (updater: (prev: ArchiveBlock[]) => ArchiveBlock[]) => {
      setBlocks((prev) => updater(prev));
      markDirty(true);
    },
    [markDirty]
  );

  const handleSave = useCallback(async () => {
    if (saving) return;

    if (isWork && !workTitle.trim()) {
      setError("Project title cannot be empty.");
      return;
    }
    if (!isWork && !expRole.trim()) {
      setError("Role title cannot be empty.");
      return;
    }

    setSaving(true);
    setError(null);

    const meta = isWork
      ? {
          title: workTitle.trim(),
          subtitle: workSubtitle.trim(),
          category: workCategory,
          year: workYear.trim() || String(new Date().getFullYear()),
          role: workRole.trim(),
          summary: workSummary.trim(),
          deliverables: splitLines(workDeliverablesText),
          tools: splitCommaList(workToolsText),
          externalUrl: workExternalUrl.trim(),
        }
      : {
          role: expRole.trim(),
          organization: expOrg.trim(),
          period: expPeriod.trim(),
          location: expLocation.trim(),
          summary: expSummary.trim(),
          bullets: splitLines(expBulletsText),
        };

    try {
      const res = await fetch("/api/admin/arsip", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          section: target.section,
          id: entryId,
          meta,
          blocks,
        }),
      });
      const payload = (await res.json()) as {
        ok?: boolean;
        entry?: CanvasSticker | ExperienceEntry;
        page?: WorkArchivePage;
        error?: string;
      };

      if (!res.ok || !payload.ok || !payload.entry || !payload.page) {
        setError(payload.error || "Failed to save changes.");
        return;
      }

      onSaved({ entry: payload.entry, page: payload.page });
      markDirty(false);
      setSaveFeedback("saved");
    } catch {
      setError("Network error while saving archive entry.");
    } finally {
      setSaving(false);
    }
  }, [
    blocks,
    entryId,
    expBulletsText,
    expLocation,
    expOrg,
    expPeriod,
    expRole,
    expSummary,
    isWork,
    markDirty,
    onSaved,
    saving,
    target.section,
    workCategory,
    workDeliverablesText,
    workExternalUrl,
    workRole,
    workSubtitle,
    workSummary,
    workTitle,
    workToolsText,
    workYear,
  ]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        void handleSave();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [handleSave]);

  useEffect(() => {
    if (!dirty) return;
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [dirty]);

  const handleDone = () => {
    if (
      dirty &&
      !window.confirm("You have unsaved changes on this page. Discard them?")
    ) {
      return;
    }
    onDirtyChange?.(false);
    onClose();
  };

  const handleDeleteClick = async () => {
    if (deleting) return;
    setDeleting(true);
    try {
      await onDelete();
    } finally {
      setDeleting(false);
    }
  };

  const moveBlock = (index: number, delta: -1 | 1) => {
    const targetIdx = index + delta;
    if (targetIdx < 0 || targetIdx >= blocks.length) return;
    updateBlocks((prev) => {
      const next = [...prev];
      [next[index], next[targetIdx]] = [next[targetIdx], next[index]];
      return next;
    });
  };

  const deleteBlock = (id: string) => {
    updateBlocks((prev) => prev.filter((b) => b.id !== id));
  };

  const replaceBlock = (id: string, nextBlock: ArchiveBlock) => {
    updateBlocks((prev) => prev.map((b) => (b.id === id ? nextBlock : b)));
  };

  const appendBlock = (type: ArchiveBlock["type"]) => {
    updateBlocks((prev) => [...prev, createBlock(type)]);
    setMode("edit");
  };

  const applyInlineWrap = (
    blockId: string,
    currentText: string,
    prefix: string,
    suffix: string,
    fallback: string
  ) => {
    const el = paragraphRefs.current[blockId];
    if (!el) return;

    const start = el.selectionStart ?? currentText.length;
    const end = el.selectionEnd ?? currentText.length;
    const selected = currentText.slice(start, end) || fallback;
    const nextText =
      currentText.slice(0, start) +
      prefix +
      selected +
      suffix +
      currentText.slice(end);

    replaceBlock(blockId, { id: blockId, type: "paragraph", text: nextText });

    requestAnimationFrame(() => {
      el.focus();
      const cursorStart = start + prefix.length;
      const cursorEnd = cursorStart + selected.length;
      el.setSelectionRange(cursorStart, cursorEnd);
    });
  };

  const handleUploadBusy = (busy: boolean) => {
    setUploadingCount((c) => Math.max(0, c + (busy ? 1 : -1)));
  };

  const previewHeading = isWork ? workTitle || "Untitled Project" : expRole || "Untitled Role";
  const previewMeta = isWork
    ? [workCategory, workRole, workYear].filter(Boolean).join(" · ")
    : [expOrg, expLocation, expPeriod].filter(Boolean).join(", ");
  const previewSummary = isWork ? workSummary : expSummary;
  const previewDeliverables = splitLines(workDeliverablesText);
  const previewTools = splitCommaList(workToolsText);
  const previewBullets = splitLines(expBulletsText);

  return (
    <div className="space-y-6">
      {/* Sticky Editor Toolbar */}
      <div className="sticky top-0 z-20 bg-[#FFFDF9]/95 backdrop-blur-sm border-y border-[#1B1917]/12 py-3 -mx-2 px-2 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <div
            role="tablist"
            aria-label="Editor view mode"
            className="inline-flex rounded-[8px] border border-[#1B1917]/15 bg-[#F4F0E8] p-0.5"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === "edit"}
              onClick={() => setMode("edit")}
              className={`min-h-[36px] px-3 rounded-[6px] inline-flex items-center gap-1.5 text-xs font-medium transition-colors cursor-pointer ${
                mode === "edit"
                  ? "bg-[#FFFDF9] text-[#1B1917] shadow-xs"
                  : "text-[#57534E] hover:text-[#1B1917]"
              }`}
            >
              <Pencil size={14} color="#B83B22" trigger="parent" />
              <span>Edit</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === "preview"}
              onClick={() => setMode("preview")}
              className={`min-h-[36px] px-3 rounded-[6px] inline-flex items-center gap-1.5 text-xs font-medium transition-colors cursor-pointer ${
                mode === "preview"
                  ? "bg-[#FFFDF9] text-[#1B1917] shadow-xs"
                  : "text-[#57534E] hover:text-[#1B1917]"
              }`}
            >
              <Eye size={14} color="#B83B22" trigger="parent" />
              <span>Preview</span>
            </button>
          </div>

          <span className="text-xs font-mono text-[#57534E]">
            {saving
              ? "Saving..."
              : uploadingCount > 0
                ? "Uploading image..."
                : dirty
                  ? "Unsaved changes"
                  : saveFeedback === "saved"
                    ? "Saved to JSON"
                    : "Ready"}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={saving || uploadingCount > 0}
            onClick={() => void handleSave()}
            className="min-h-[40px] px-4 rounded-[8px] bg-[#B83B22] hover:bg-[#9A2E18] disabled:opacity-50 text-[#FFFDF9] inline-flex items-center gap-1.5 text-xs sm:text-sm font-medium transition-colors cursor-pointer"
          >
            <Save size={15} color="#FFFDF9" trigger="parent" />
            <span>{saving ? "Saving..." : "Save"}</span>
          </button>
          <button
            type="button"
            onClick={handleDone}
            className="min-h-[40px] px-3.5 rounded-[8px] border border-[#1B1917]/20 hover:border-[#1B1917] bg-[#FFFDF9] text-[#1B1917] text-xs sm:text-sm font-medium transition-colors cursor-pointer"
          >
            Done
          </button>
          <button
            type="button"
            disabled={deleting || saving}
            onClick={() => void handleDeleteClick()}
            aria-label={`Delete ${previewHeading}`}
            title="Delete entry"
            className="min-h-[40px] min-w-[40px] px-2.5 rounded-[8px] border border-[#1B1917]/15 hover:border-[#B83B22] hover:bg-[#FDE7D4]/60 text-[#9A2E18] inline-flex items-center justify-center transition-colors cursor-pointer disabled:opacity-40"
          >
            <Trash size={15} color="#9A2E18" trigger="parent" />
          </button>
        </div>
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-[10px] border border-[#B83B22]/40 bg-[#FDE7D4] px-4 py-3 text-xs sm:text-sm text-[#9A2E18] flex items-center justify-between gap-3"
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={() => setError(null)}
            className="text-xs font-medium underline underline-offset-2 cursor-pointer shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {mode === "preview" ? (
        <div className="rounded-[12px] border border-[#1B1917]/15 bg-[#FFFDF9] p-5 sm:p-7 space-y-6">
          <div className="space-y-1.5 border-b border-[#1B1917]/10 pb-4">
            <p className="font-mono text-[11px] uppercase tracking-wider text-[#57534E]">
              Preview
            </p>
            <h2 className="font-display text-2xl sm:text-[30px] font-medium tracking-tight text-[#1B1917] leading-snug">
              {previewHeading}
            </h2>
            {previewMeta && (
              <p className="text-[14px] text-[#57534E]">{previewMeta}</p>
            )}
          </div>

          {previewSummary && (
            <p className="text-[15px] sm:text-[16px] text-[#1B1917] leading-[1.75]">
              {previewSummary}
            </p>
          )}

          {blocks.length > 0 ? (
            <ArchiveBlockRenderer blocks={blocks} />
          ) : (
            <p className="text-sm text-[#57534E]">
              No body blocks yet. Switch back to Edit to add headings,
              paragraphs, or framed images.
            </p>
          )}

          {isWork && (previewDeliverables.length > 0 || previewTools.length > 0) && (
            <div className="border-t border-[#1B1917]/10 pt-5 space-y-3">
              {previewDeliverables.length > 0 && (
                <div className="space-y-1">
                  <p className="font-mono text-[11px] uppercase tracking-wider text-[#57534E]">
                    Deliverables
                  </p>
                  <ul className="list-none space-y-1 text-[14px] text-[#1B1917]">
                    {previewDeliverables.map((d) => (
                      <li key={d}>{d}</li>
                    ))}
                  </ul>
                </div>
              )}
              {previewTools.length > 0 && (
                <p className="text-[14px] text-[#57534E]">
                  Tools: {previewTools.join(", ")}
                </p>
              )}
            </div>
          )}

          {!isWork && previewBullets.length > 0 && (
            <ul className="list-none space-y-2 border-t border-[#1B1917]/10 pt-4 text-[15px] text-[#1B1917] leading-[1.7]">
              {previewBullets.map((b) => (
                <li key={b}>{b}</li>
              ))}
            </ul>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {/* Entry Metadata Card */}
          <div className="rounded-[10px] border border-[#1B1917]/15 bg-[#F4F0E8]/35 p-4 space-y-3">
            <p className="font-mono text-[11px] uppercase tracking-wider text-[#57534E]">
              {isWork ? "Project Details" : "Entry Details"}
            </p>

            {isWork ? (
              <div className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div className="sm:col-span-2 space-y-1">
                    <label
                      htmlFor="meta-work-title"
                      className="block text-xs font-medium text-[#57534E]"
                    >
                      Title
                    </label>
                    <input
                      id="meta-work-title"
                      type="text"
                      value={workTitle}
                      onChange={(e) => {
                        setWorkTitle(e.target.value);
                        markDirty(true);
                      }}
                      className="w-full min-h-[38px] px-3 rounded-[8px] border border-[#1B1917]/15 bg-[#FFFDF9] text-sm font-medium text-[#1B1917]"
                    />
                  </div>
                  <div className="space-y-1">
                    <label
                      htmlFor="meta-work-category"
                      className="block text-xs font-medium text-[#57534E]"
                    >
                      Category
                    </label>
                    <select
                      id="meta-work-category"
                      value={workCategory}
                      onChange={(e) => {
                        setWorkCategory(e.target.value as ProjectCategory);
                        markDirty(true);
                      }}
                      className="w-full min-h-[38px] px-2.5 rounded-[8px] border border-[#1B1917]/15 bg-[#FFFDF9] text-sm text-[#1B1917]"
                    >
                      {WORK_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div className="sm:col-span-2 space-y-1">
                    <label
                      htmlFor="meta-work-role"
                      className="block text-xs font-medium text-[#57534E]"
                    >
                      Role
                    </label>
                    <input
                      id="meta-work-role"
                      type="text"
                      value={workRole}
                      onChange={(e) => {
                        setWorkRole(e.target.value);
                        markDirty(true);
                      }}
                      placeholder="e.g. Brand Designer"
                      className="w-full min-h-[38px] px-3 rounded-[8px] border border-[#1B1917]/15 bg-[#FFFDF9] text-xs sm:text-sm text-[#1B1917]"
                    />
                  </div>
                  <div className="space-y-1">
                    <label
                      htmlFor="meta-work-year"
                      className="block text-xs font-medium text-[#57534E]"
                    >
                      Year
                    </label>
                    <input
                      id="meta-work-year"
                      type="text"
                      value={workYear}
                      onChange={(e) => {
                        setWorkYear(e.target.value);
                        markDirty(true);
                      }}
                      className="w-full min-h-[38px] px-3 rounded-[8px] border border-[#1B1917]/15 bg-[#FFFDF9] text-xs sm:text-sm text-[#1B1917]"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label
                    htmlFor="meta-work-subtitle"
                    className="block text-xs font-medium text-[#57534E]"
                  >
                    Subtitle (shown on desk sticker)
                  </label>
                  <input
                    id="meta-work-subtitle"
                    type="text"
                    value={workSubtitle}
                    onChange={(e) => {
                      setWorkSubtitle(e.target.value);
                      markDirty(true);
                    }}
                    placeholder="Short desk subtitle"
                    className="w-full min-h-[38px] px-3 rounded-[8px] border border-[#1B1917]/15 bg-[#FFFDF9] text-xs sm:text-sm text-[#1B1917]"
                  />
                </div>

                <div className="space-y-1">
                  <label
                    htmlFor="meta-work-summary"
                    className="block text-xs font-medium text-[#57534E]"
                  >
                    Lead Summary
                  </label>
                  <textarea
                    id="meta-work-summary"
                    rows={2}
                    value={workSummary}
                    onChange={(e) => {
                      setWorkSummary(e.target.value);
                      markDirty(true);
                    }}
                    placeholder="Short 1-2 sentence overview shown above the article blocks..."
                    className="w-full px-3 py-2 rounded-[8px] border border-[#1B1917]/15 bg-[#FFFDF9] text-xs sm:text-sm text-[#1B1917] resize-y"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div className="space-y-1">
                    <label
                      htmlFor="meta-work-deliverables"
                      className="block text-xs font-medium text-[#57534E]"
                    >
                      Deliverables (one per line)
                    </label>
                    <textarea
                      id="meta-work-deliverables"
                      rows={3}
                      value={workDeliverablesText}
                      onChange={(e) => {
                        setWorkDeliverablesText(e.target.value);
                        markDirty(true);
                      }}
                      placeholder="Primary wordmark&#10;Print collateral"
                      className="w-full px-3 py-2 rounded-[8px] border border-[#1B1917]/15 bg-[#FFFDF9] text-xs text-[#1B1917] resize-y"
                    />
                  </div>
                  <div className="space-y-2.5">
                    <div className="space-y-1">
                      <label
                        htmlFor="meta-work-tools"
                        className="block text-xs font-medium text-[#57534E]"
                      >
                        Tools (comma-separated)
                      </label>
                      <input
                        id="meta-work-tools"
                        type="text"
                        value={workToolsText}
                        onChange={(e) => {
                          setWorkToolsText(e.target.value);
                          markDirty(true);
                        }}
                        placeholder="Figma, Illustrator, Next.js"
                        className="w-full min-h-[38px] px-3 rounded-[8px] border border-[#1B1917]/15 bg-[#FFFDF9] text-xs text-[#1B1917]"
                      />
                    </div>
                    <div className="space-y-1">
                      <label
                        htmlFor="meta-work-url"
                        className="block text-xs font-medium text-[#57534E]"
                      >
                        External Link (optional)
                      </label>
                      <input
                        id="meta-work-url"
                        type="text"
                        value={workExternalUrl}
                        onChange={(e) => {
                          setWorkExternalUrl(e.target.value);
                          markDirty(true);
                        }}
                        placeholder="https://..."
                        className="w-full min-h-[38px] px-3 rounded-[8px] border border-[#1B1917]/15 bg-[#FFFDF9] text-xs text-[#1B1917]"
                      />
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div className="space-y-1">
                    <label
                      htmlFor="meta-exp-role"
                      className="block text-xs font-medium text-[#57534E]"
                    >
                      Role / Title
                    </label>
                    <input
                      id="meta-exp-role"
                      type="text"
                      value={expRole}
                      onChange={(e) => {
                        setExpRole(e.target.value);
                        markDirty(true);
                      }}
                      className="w-full min-h-[38px] px-3 rounded-[8px] border border-[#1B1917]/15 bg-[#FFFDF9] text-sm font-medium text-[#1B1917]"
                    />
                  </div>
                  <div className="space-y-1">
                    <label
                      htmlFor="meta-exp-org"
                      className="block text-xs font-medium text-[#57534E]"
                    >
                      Organization
                    </label>
                    <input
                      id="meta-exp-org"
                      type="text"
                      value={expOrg}
                      onChange={(e) => {
                        setExpOrg(e.target.value);
                        markDirty(true);
                      }}
                      placeholder="Studio, company, or collective"
                      className="w-full min-h-[38px] px-3 rounded-[8px] border border-[#1B1917]/15 bg-[#FFFDF9] text-xs sm:text-sm text-[#1B1917]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div className="space-y-1">
                    <label
                      htmlFor="meta-exp-period"
                      className="block text-xs font-medium text-[#57534E]"
                    >
                      Period
                    </label>
                    <input
                      id="meta-exp-period"
                      type="text"
                      value={expPeriod}
                      onChange={(e) => {
                        setExpPeriod(e.target.value);
                        markDirty(true);
                      }}
                      placeholder="e.g. 2024 - Present"
                      className="w-full min-h-[38px] px-3 rounded-[8px] border border-[#1B1917]/15 bg-[#FFFDF9] text-xs sm:text-sm text-[#1B1917]"
                    />
                  </div>
                  <div className="space-y-1">
                    <label
                      htmlFor="meta-exp-location"
                      className="block text-xs font-medium text-[#57534E]"
                    >
                      Location (optional)
                    </label>
                    <input
                      id="meta-exp-location"
                      type="text"
                      value={expLocation}
                      onChange={(e) => {
                        setExpLocation(e.target.value);
                        markDirty(true);
                      }}
                      placeholder="City, Country"
                      className="w-full min-h-[38px] px-3 rounded-[8px] border border-[#1B1917]/15 bg-[#FFFDF9] text-xs sm:text-sm text-[#1B1917]"
                    />
                  </div>
                </div>

                <div className="space-y-1">
                  <label
                    htmlFor="meta-exp-summary"
                    className="block text-xs font-medium text-[#57534E]"
                  >
                    Lead Summary
                  </label>
                  <textarea
                    id="meta-exp-summary"
                    rows={2}
                    value={expSummary}
                    onChange={(e) => {
                      setExpSummary(e.target.value);
                      markDirty(true);
                    }}
                    placeholder="Concise 1-2 sentence overview of your responsibilities and impact..."
                    className="w-full px-3 py-2 rounded-[8px] border border-[#1B1917]/15 bg-[#FFFDF9] text-xs sm:text-sm text-[#1B1917] resize-y"
                  />
                </div>

                <div className="space-y-1">
                  <label
                    htmlFor="meta-exp-bullets"
                    className="block text-xs font-medium text-[#57534E]"
                  >
                    Highlights / Key Bullets (optional, one per line)
                  </label>
                  <textarea
                    id="meta-exp-bullets"
                    rows={2}
                    value={expBulletsText}
                    onChange={(e) => {
                      setExpBulletsText(e.target.value);
                      markDirty(true);
                    }}
                    placeholder="Led design direction for..."
                    className="w-full px-3 py-2 rounded-[8px] border border-[#1B1917]/15 bg-[#FFFDF9] text-xs text-[#1B1917] resize-y"
                  />
                </div>
              </div>
            )}
          </div>

          {blocks.length === 0 && (
            <div className="rounded-[10px] border border-dashed border-[#1B1917]/25 bg-[#F4F0E8]/40 p-6 text-center text-sm text-[#57534E]">
              No body blocks yet. Use the buttons below to add headings,
              paragraphs, or framed images.
            </div>
          )}

          {blocks.map((block, index) => (
            <div
              key={block.id}
              className="rounded-[10px] border border-[#1B1917]/15 bg-[#FFFDF9] p-4 space-y-3"
            >
              {/* Block Card Header */}
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#1B1917]/10">
                <span className="font-mono text-[11px] uppercase tracking-wider text-[#57534E]">
                  {BLOCK_TYPE_LABELS[block.type]}
                </span>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    disabled={index === 0}
                    onClick={() => moveBlock(index, -1)}
                    aria-label="Move block up"
                    className="min-h-[32px] min-w-[32px] inline-flex items-center justify-center rounded-[6px] border border-[#1B1917]/15 hover:border-[#1B1917] disabled:opacity-35 text-[#1B1917] cursor-pointer disabled:cursor-default transition-colors"
                  >
                    <MoveUpIcon />
                  </button>
                  <button
                    type="button"
                    disabled={index === blocks.length - 1}
                    onClick={() => moveBlock(index, 1)}
                    aria-label="Move block down"
                    className="min-h-[32px] min-w-[32px] inline-flex items-center justify-center rounded-[6px] border border-[#1B1917]/15 hover:border-[#1B1917] disabled:opacity-35 text-[#1B1917] cursor-pointer disabled:cursor-default transition-colors"
                  >
                    <MoveDownIcon />
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteBlock(block.id)}
                    aria-label={`Delete ${BLOCK_TYPE_LABELS[block.type]} block`}
                    className="min-h-[32px] min-w-[32px] inline-flex items-center justify-center rounded-[6px] border border-[#1B1917]/15 hover:border-[#B83B22] hover:bg-[#FDE7D4]/60 text-[#9A2E18] cursor-pointer transition-colors"
                  >
                    <Trash size={14} color="#9A2E18" trigger="parent" />
                  </button>
                </div>
              </div>

              {/* Block-Specific Inputs */}
              {block.type === "heading" && (
                <div className="space-y-2.5">
                  <div className="flex items-center gap-1.5">
                    {([2, 3] as const).map((lvl) => (
                      <button
                        key={lvl}
                        type="button"
                        onClick={() =>
                          replaceBlock(block.id, { ...block, level: lvl })
                        }
                        className={`px-2.5 py-1 rounded-[6px] text-xs font-mono border transition-colors cursor-pointer ${
                          block.level === lvl
                            ? "bg-[#1B1917] border-[#1B1917] text-[#FFFDF9]"
                            : "bg-[#FFFDF9] border-[#1B1917]/15 hover:border-[#1B1917] text-[#1B1917]"
                        }`}
                      >
                        H{lvl}
                      </button>
                    ))}
                  </div>
                  <input
                    type="text"
                    value={block.text}
                    onChange={(e) =>
                      replaceBlock(block.id, { ...block, text: e.target.value })
                    }
                    placeholder="Section heading..."
                    className={`w-full min-h-[42px] px-3 rounded-[8px] border border-[#1B1917]/15 bg-[#F4F0E8]/35 font-display font-medium text-[#1B1917] placeholder:text-[#57534E]/60 ${
                      block.level === 2 ? "text-lg sm:text-xl" : "text-base sm:text-lg"
                    }`}
                  />
                </div>
              )}

              {block.type === "paragraph" && (
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        applyInlineWrap(block.id, block.text, "**", "**", "bold text")
                      }
                      aria-label="Bold selection"
                      className="min-h-[32px] px-2.5 rounded-[6px] border border-[#1B1917]/15 hover:border-[#1B1917] bg-[#F4F0E8]/50 inline-flex items-center gap-1 text-xs text-[#1B1917] cursor-pointer"
                    >
                      <Bold size={13} color="#1B1917" trigger="parent" />
                      <span>Bold</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        applyInlineWrap(block.id, block.text, "*", "*", "italic text")
                      }
                      aria-label="Italic selection"
                      className="min-h-[32px] px-2.5 rounded-[6px] border border-[#1B1917]/15 hover:border-[#1B1917] bg-[#F4F0E8]/50 inline-flex items-center gap-1 text-xs text-[#1B1917] cursor-pointer"
                    >
                      <Italic size={13} color="#1B1917" trigger="parent" />
                      <span>Italic</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        applyInlineWrap(
                          block.id,
                          block.text,
                          "[",
                          "](https://example.com)",
                          "link label"
                        )
                      }
                      aria-label="Insert link"
                      className="min-h-[32px] px-2.5 rounded-[6px] border border-[#1B1917]/15 hover:border-[#1B1917] bg-[#F4F0E8]/50 inline-flex items-center gap-1 text-xs text-[#1B1917] cursor-pointer"
                    >
                      <LinkIcon size={13} color="#1B1917" trigger="parent" />
                      <span>Link</span>
                    </button>
                  </div>
                  <textarea
                    ref={(el) => {
                      paragraphRefs.current[block.id] = el;
                    }}
                    rows={4}
                    value={block.text}
                    onChange={(e) =>
                      replaceBlock(block.id, { ...block, text: e.target.value })
                    }
                    placeholder="Write notes here. Pasted formatting is automatically cleaned."
                    className="w-full px-3 py-2.5 rounded-[8px] border border-[#1B1917]/15 bg-[#F4F0E8]/35 text-[15px] text-[#1B1917] leading-relaxed placeholder:text-[#57534E]/60 resize-y"
                  />
                </div>
              )}

              {block.type === "list" && (
                <div className="space-y-2">
                  {block.items.map((itemText, itemIdx) => (
                    <div key={`${block.id}-row-${itemIdx}`} className="flex items-center gap-2">
                      <span
                        className="w-1.5 h-1.5 rounded-full bg-[#B83B22] shrink-0"
                        aria-hidden="true"
                      />
                      <input
                        type="text"
                        value={itemText}
                        onChange={(e) => {
                          const nextItems = block.items.map((v, i) =>
                            i === itemIdx ? e.target.value : v
                          );
                          replaceBlock(block.id, { ...block, items: nextItems });
                        }}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            const nextItems = [...block.items];
                            nextItems.splice(itemIdx + 1, 0, "");
                            replaceBlock(block.id, { ...block, items: nextItems });
                          }
                        }}
                        placeholder="Bullet point..."
                        className="flex-1 min-h-[38px] px-3 rounded-[8px] border border-[#1B1917]/15 bg-[#F4F0E8]/35 text-sm text-[#1B1917] placeholder:text-[#57534E]/60"
                      />
                      <button
                        type="button"
                        disabled={block.items.length <= 1}
                        onClick={() => {
                          const nextItems = block.items.filter(
                            (_, i) => i !== itemIdx
                          );
                          replaceBlock(block.id, { ...block, items: nextItems });
                        }}
                        aria-label="Remove bullet"
                        className="min-h-[36px] px-2.5 rounded-[6px] border border-[#1B1917]/15 hover:border-[#B83B22] disabled:opacity-35 text-xs text-[#9A2E18] cursor-pointer disabled:cursor-default"
                      >
                        Remove
                      </button>
                    </div>
                  ))}
                  <button
                    type="button"
                    onClick={() =>
                      replaceBlock(block.id, {
                        ...block,
                        items: [...block.items, ""],
                      })
                    }
                    className="min-h-[36px] px-3 rounded-[8px] border border-[#1B1917]/15 hover:border-[#1B1917] bg-[#F4F0E8]/50 text-xs font-medium text-[#1B1917] cursor-pointer"
                  >
                    + Add bullet
                  </button>
                </div>
              )}

              {block.type === "quote" && (
                <div className="space-y-2">
                  <textarea
                    rows={3}
                    value={block.text}
                    onChange={(e) =>
                      replaceBlock(block.id, { ...block, text: e.target.value })
                    }
                    placeholder="Pull quote or design note..."
                    className="w-full px-3 py-2.5 rounded-[8px] border border-[#1B1917]/15 bg-[#F4F0E8]/35 text-[15px] italic text-[#1B1917] leading-relaxed placeholder:text-[#57534E]/60 resize-y"
                  />
                  <input
                    type="text"
                    value={block.attribution ?? ""}
                    onChange={(e) =>
                      replaceBlock(block.id, {
                        ...block,
                        attribution: e.target.value,
                      })
                    }
                    placeholder="Optional attribution (e.g. Client, Creative Director)"
                    className="w-full min-h-[38px] px-3 rounded-[8px] border border-[#1B1917]/15 bg-[#FFFDF9] text-xs text-[#1B1917] placeholder:text-[#57534E]/60"
                  />
                </div>
              )}

              {block.type === "image" && (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] font-mono uppercase tracking-wider text-[#57534E] mr-1">
                      Frame Ratio
                    </span>
                    {IMAGE_ASPECT_OPTIONS.map((opt) => {
                      const active = block.aspect === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() =>
                            replaceBlock(block.id, {
                              ...block,
                              aspect: opt.value,
                            })
                          }
                          className={`px-2.5 py-1 rounded-[6px] text-xs font-medium border transition-colors cursor-pointer ${
                            active
                              ? "bg-[#B83B22] border-[#B83B22] text-[#FFFDF9]"
                              : "bg-[#FFFDF9] border-[#1B1917]/15 hover:border-[#1B1917] text-[#1B1917]"
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>

                  <ImageDropControl
                    entryId={entryId}
                    url={block.url}
                    aspect={block.aspect}
                    focalPoint={block.focalPoint}
                    alt={block.alt}
                    caption={block.caption}
                    uploading={uploadingCount > 0}
                    onUploadingChange={handleUploadBusy}
                    onError={setError}
                    onChange={(patch) =>
                      replaceBlock(block.id, {
                        ...block,
                        ...patch,
                      })
                    }
                  />
                </div>
              )}

              {block.type === "image-grid" && (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] font-mono uppercase tracking-wider text-[#57534E] mr-1">
                      Frame Ratio (shared by both images)
                    </span>
                    {GRID_ASPECT_OPTIONS.map((opt) => {
                      const active = block.aspect === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() =>
                            replaceBlock(block.id, {
                              ...block,
                              aspect: opt.value as GridAspectPreset,
                            })
                          }
                          className={`px-2.5 py-1 rounded-[6px] text-xs font-medium border transition-colors cursor-pointer ${
                            active
                              ? "bg-[#B83B22] border-[#B83B22] text-[#FFFDF9]"
                              : "bg-[#FFFDF9] border-[#1B1917]/15 hover:border-[#1B1917] text-[#1B1917]"
                          }`}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {([0, 1] as const).map((slotIdx) => {
                      const slot = block.items[slotIdx];
                      return (
                        <div
                          key={`${block.id}-slot-${slotIdx}`}
                          className="rounded-[8px] border border-[#1B1917]/12 bg-[#F4F0E8]/25 p-3 space-y-2"
                        >
                          <p className="font-mono text-[10px] uppercase tracking-wider text-[#57534E]">
                            Column {slotIdx + 1}
                          </p>
                          <ImageDropControl
                            entryId={entryId}
                            url={slot.url}
                            aspect={block.aspect}
                            focalPoint={slot.focalPoint}
                            alt={slot.alt}
                            caption={slot.caption}
                            uploading={uploadingCount > 0}
                            onUploadingChange={handleUploadBusy}
                            onError={setError}
                            onChange={(patch) => {
                              const nextItems: [ImageSlot, ImageSlot] = [
                                slotIdx === 0 ? { ...slot, ...patch } : block.items[0],
                                slotIdx === 1 ? { ...slot, ...patch } : block.items[1],
                              ];
                              replaceBlock(block.id, {
                                ...block,
                                items: nextItems,
                              });
                            }}
                          />
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {block.type === "divider" && (
                <div className="py-2">
                  <hr className="border-0 border-t border-[#1B1917]/20" />
                </div>
              )}
            </div>
          ))}

          {/* + Add Block Palette */}
          <div className="rounded-[10px] border border-dashed border-[#1B1917]/25 bg-[#F4F0E8]/45 p-4 space-y-3">
            <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-[#57534E]">
              <PlusSquare size={15} color="#B83B22" trigger="parent" />
              <span>Add Block</span>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => appendBlock("heading")}
                className="min-h-[38px] px-3 rounded-[8px] border border-[#1B1917]/20 hover:border-[#1B1917] bg-[#FFFDF9] text-xs font-medium text-[#1B1917] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <Heading size={14} color="#B83B22" trigger="parent" />
                <span>Heading</span>
              </button>
              <button
                type="button"
                onClick={() => appendBlock("paragraph")}
                className="min-h-[38px] px-3 rounded-[8px] border border-[#1B1917]/20 hover:border-[#1B1917] bg-[#FFFDF9] text-xs font-medium text-[#1B1917] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <Type size={14} color="#B83B22" trigger="parent" />
                <span>Paragraph</span>
              </button>
              <button
                type="button"
                onClick={() => appendBlock("image")}
                className="min-h-[38px] px-3 rounded-[8px] border border-[#1B1917]/20 hover:border-[#1B1917] bg-[#FFFDF9] text-xs font-medium text-[#1B1917] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <ImageIcon size={14} color="#B83B22" trigger="parent" />
                <span>Single Image</span>
              </button>
              <button
                type="button"
                onClick={() => appendBlock("image-grid")}
                className="min-h-[38px] px-3 rounded-[8px] border border-[#1B1917]/20 hover:border-[#1B1917] bg-[#FFFDF9] text-xs font-medium text-[#1B1917] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <Images size={14} color="#B83B22" trigger="parent" />
                <span>2-Col Images</span>
              </button>
              <button
                type="button"
                onClick={() => appendBlock("list")}
                className="min-h-[38px] px-3 rounded-[8px] border border-[#1B1917]/20 hover:border-[#1B1917] bg-[#FFFDF9] text-xs font-medium text-[#1B1917] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <List size={14} color="#B83B22" trigger="parent" />
                <span>Bullet List</span>
              </button>
              <button
                type="button"
                onClick={() => appendBlock("quote")}
                className="min-h-[38px] px-3 rounded-[8px] border border-[#1B1917]/20 hover:border-[#1B1917] bg-[#FFFDF9] text-xs font-medium text-[#1B1917] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <Quote size={14} color="#B83B22" trigger="parent" />
                <span>Quote</span>
              </button>
              <button
                type="button"
                onClick={() => appendBlock("divider")}
                className="min-h-[38px] px-3 rounded-[8px] border border-[#1B1917]/20 hover:border-[#1B1917] bg-[#FFFDF9] text-xs font-medium text-[#1B1917] inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <span>Divider</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
