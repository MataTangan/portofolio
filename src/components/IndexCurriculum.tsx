"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  AppWindow,
  Briefcase,
  Calendar,
  ExternalLink,
  Folder,
  FolderOpen,
  Home,
  Layers,
  Pencil,
  Sidebar,
  Trash,
  UserRound,
  Users,
} from "kubai-icons-react/duotone";
import type {
  CanvasSticker,
  ExperienceEntry,
  ProjectCategory,
  SiteProfile,
  WorkEntry,
} from "@/data/portfolio";
import type { ArchivePagesMap, WorkArchivePage } from "@/lib/archiveBlocks";
import ArchiveBlockEditor from "./ArchiveBlockEditor";
import ArchiveBlockRenderer from "./ArchiveBlockRenderer";

interface IndexCurriculumProps {
  profile: SiteProfile;
  works: WorkEntry[];
  stickers: CanvasSticker[];
  initialWorkPages: ArchivePagesMap;
  isDev?: boolean;
}

type FolderId = "works" | "experience" | "community";

type ArchiveNode =
  | { kind: "folder"; folderId: FolderId }
  | { kind: "work"; id: string }
  | { kind: "experience"; id: string }
  | { kind: "community"; id: string };

const FOLDER_LABELS: Record<FolderId, string> = {
  works: "Works",
  experience: "Experience",
  community: "Community",
};

const FOLDER_PARAM_KEYS: Record<FolderId, string> = {
  works: "work",
  experience: "experience",
  community: "community",
};

const FOLDER_ORDER: FolderId[] = ["works", "experience", "community"];

function WorkCategoryIcon({
  category,
  size = 17,
}: {
  category: ProjectCategory;
  size?: number;
}) {
  switch (category) {
    case "Branding":
      return <Layers size={size} color="#FF5500" trigger="parent" />;
    case "UI":
      return <AppWindow size={size} color="#FF5500" trigger="parent" />;
    case "Event":
      return <Calendar size={size} color="#FF5500" trigger="parent" />;
  }
}

function FolderChevron({ expanded }: { expanded: boolean }) {
  return (
    <svg
      width="10"
      height="10"
      viewBox="0 0 10 10"
      fill="none"
      aria-hidden="true"
      className={`shrink-0 text-[#666666] transition-transform duration-200 ${
        expanded ? "rotate-90" : "rotate-0"
      }`}
    >
      <path
        d="M3.25 1.75L6.75 5L3.25 8.25"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function PlusIcon() {
  return (
    <svg
      width="14"
      height="14"
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M8 3.25V12.75M3.25 8H12.75"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
    </svg>
  );
}

function TreeBranchLine({ isLast }: { isLast: boolean }) {
  if (isLast) {
    return (
      <span
        aria-hidden="true"
        className="pointer-events-none absolute z-10 left-[44px] top-0 h-[calc(50%+1px)] w-[10px] border-l border-b border-[#111111]/20"
      />
    );
  }

  return (
    <>
      <span
        aria-hidden="true"
        className="pointer-events-none absolute z-10 left-[44px] top-0 bottom-0 w-px bg-[#111111]/20"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute z-10 left-[45px] top-1/2 w-[9px] h-px bg-[#111111]/20"
      />
    </>
  );
}

export default function IndexCurriculum({
  profile,
  works: initialWorks,
  stickers,
  initialWorkPages,
  isDev = false,
}: IndexCurriculumProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const workParam = searchParams.get("work");
  const expParam = searchParams.get("experience");
  const commParam = searchParams.get("community");

  const [works, setWorks] = useState<WorkEntry[]>(initialWorks);
  const [experiences, setExperiences] = useState<ExperienceEntry[]>(
    profile.experience
  );
  const [communities, setCommunities] = useState<ExperienceEntry[]>(
    profile.otherExperience
  );
  const [archivePages, setArchivePages] =
    useState<ArchivePagesMap>(initialWorkPages);

  const [prevWorksProp, setPrevWorksProp] = useState(initialWorks);
  const [prevExpProp, setPrevExpProp] = useState(profile.experience);
  const [prevCommProp, setPrevCommProp] = useState(profile.otherExperience);
  const [prevPagesProp, setPrevPagesProp] = useState(initialWorkPages);

  if (initialWorks !== prevWorksProp) {
    setPrevWorksProp(initialWorks);
    setWorks(initialWorks);
  }
  if (profile.experience !== prevExpProp) {
    setPrevExpProp(profile.experience);
    setExperiences(profile.experience);
  }
  if (profile.otherExperience !== prevCommProp) {
    setPrevCommProp(profile.otherExperience);
    setCommunities(profile.otherExperience);
  }
  if (initialWorkPages !== prevPagesProp) {
    setPrevPagesProp(initialWorkPages);
    setArchivePages(initialWorkPages);
  }

  const [nonEntryNode, setNonEntryNode] = useState<{
    kind: "folder";
    folderId: FolderId;
  }>({ kind: "folder", folderId: "works" });

  const currentNode: ArchiveNode = workParam
    ? { kind: "work", id: workParam }
    : expParam
      ? { kind: "experience", id: expParam }
      : commParam
        ? { kind: "community", id: commParam }
        : nonEntryNode;

  const [editingTarget, setEditingTarget] = useState<{
    section: FolderId;
    id: string;
  } | null>(null);
  const [editorDirty, setEditorDirty] = useState(false);
  const [creatingSection, setCreatingSection] = useState<FolderId | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const currentEntrySection: FolderId | null =
    currentNode.kind === "work"
      ? "works"
      : currentNode.kind === "experience"
        ? "experience"
        : currentNode.kind === "community"
          ? "community"
          : null;

  const isEditingCurrent = Boolean(
    isDev &&
      editingTarget &&
      currentEntrySection === editingTarget.section &&
      "id" in currentNode &&
      currentNode.id === editingTarget.id
  );

  const prefersReducedMotion = useReducedMotion();

  const [expandedFolder, setExpandedFolder] = useState<FolderId | null>(
    () => currentEntrySection ?? "works"
  );
  const [prevEntrySection, setPrevEntrySection] = useState<FolderId | null>(
    currentEntrySection
  );

  if (currentEntrySection !== prevEntrySection) {
    setPrevEntrySection(currentEntrySection);
    if (currentEntrySection) {
      setExpandedFolder(currentEntrySection);
    }
  }

  const panelEase = [0.22, 1, 0.36, 1] as const;

  const folderSlideTransition = prefersReducedMotion
    ? { duration: 0 }
    : { duration: 0.3, ease: panelEase };

  const sidebarEnterTransition = prefersReducedMotion
    ? { duration: 0 }
    : { duration: 0.42, ease: panelEase };

  const mainEnterTransition = prefersReducedMotion
    ? { duration: 0 }
    : { duration: 0.56, delay: 0.08, ease: panelEase };

  const entryKey =
    currentNode.kind === "folder"
      ? "empty"
      : `${currentNode.kind}:${currentNode.id}`;

  const entrySlideTransition = prefersReducedMotion
    ? { duration: 0 }
    : { duration: 0.34, ease: panelEase };

  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  const mobileOpenBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!mobileSidebarOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setMobileSidebarOpen(false);
        mobileOpenBtnRef.current?.focus();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [mobileSidebarOpen]);

  const confirmLeaveEditor = () => {
    if (
      isEditingCurrent &&
      editorDirty &&
      !window.confirm("You have unsaved changes on this page. Discard them?")
    ) {
      return false;
    }
    return true;
  };

  const navigate = (next: ArchiveNode) => {
    if (!confirmLeaveEditor()) return;

    setEditingTarget(null);
    setEditorDirty(false);
    setActionError(null);
    setMobileSidebarOpen(false);

    if (
      next.kind === "work" ||
      next.kind === "experience" ||
      next.kind === "community"
    ) {
      const folderId: FolderId =
        next.kind === "work" ? "works" : next.kind;
      setExpandedFolder(folderId);
      router.push(
        `/arsip?${FOLDER_PARAM_KEYS[folderId]}=${encodeURIComponent(next.id)}`,
        { scroll: false }
      );
      return;
    }

    setNonEntryNode(next);
    if (workParam || expParam || commParam) {
      router.push("/arsip", { scroll: false });
    }
  };

  const handleFolderClick = (folderId: FolderId) => {
    setExpandedFolder((prev) => (prev === folderId ? null : folderId));
    navigate({ kind: "folder", folderId });
  };

  const handleCreateEntry = async (folderId: FolderId) => {
    if (!isDev || creatingSection) return;
    if (!confirmLeaveEditor()) return;

    setActionError(null);
    setCreatingSection(folderId);
    try {
      const res = await fetch("/api/admin/arsip", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ section: folderId }),
      });
      const payload = (await res.json()) as {
        ok?: boolean;
        entry?: WorkEntry | ExperienceEntry;
        page?: WorkArchivePage;
        error?: string;
      };

      if (!res.ok || !payload.ok || !payload.entry || !payload.page) {
        setActionError(payload.error || "Failed to create new entry.");
        return;
      }

      const createdEntry = payload.entry;
      const createdPage = payload.page;

      if (folderId === "works") {
        setWorks((prev) => [...prev, createdEntry as WorkEntry]);
      } else if (folderId === "experience") {
        setExperiences((prev) => [...prev, createdEntry as ExperienceEntry]);
      } else {
        setCommunities((prev) => [...prev, createdEntry as ExperienceEntry]);
      }

      setArchivePages((prev) => ({
        ...prev,
        [createdEntry.id]: createdPage,
      }));
      setExpandedFolder(folderId);
      setMobileSidebarOpen(false);
      setEditorDirty(false);
      setEditingTarget({ section: folderId, id: createdEntry.id });

      router.push(
        `/arsip?${FOLDER_PARAM_KEYS[folderId]}=${encodeURIComponent(createdEntry.id)}`,
        { scroll: false }
      );
      router.refresh();
    } catch {
      setActionError("Network error while creating entry.");
    } finally {
      setCreatingSection(null);
    }
  };

  const handleDeleteEntry = async (
    section: FolderId,
    id: string,
    label: string
  ) => {
    if (!isDev || deletingId) return;
    if (
      !window.confirm(
        `Delete "${label}"? This removes it permanently from your archive.`
      )
    ) {
      return;
    }

    setActionError(null);
    setDeletingId(id);
    try {
      const res = await fetch("/api/admin/arsip", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ section, id }),
      });
      const payload = (await res.json()) as { ok?: boolean; error?: string };

      if (!res.ok || !payload.ok) {
        setActionError(payload.error || "Failed to delete entry.");
        return;
      }

      if (section === "works") {
        setWorks((prev) => prev.filter((item) => item.id !== id));
      } else if (section === "experience") {
        setExperiences((prev) => prev.filter((item) => item.id !== id));
      } else {
        setCommunities((prev) => prev.filter((item) => item.id !== id));
      }

      setArchivePages((prev) => {
        if (!(id in prev)) return prev;
        const next = { ...prev };
        delete next[id];
        return next;
      });

      const wasViewingDeleted =
        currentEntrySection === section &&
        "id" in currentNode &&
        currentNode.id === id;

      if (editingTarget?.id === id) {
        setEditingTarget(null);
        setEditorDirty(false);
      }

      if (wasViewingDeleted) {
        setNonEntryNode({ kind: "folder", folderId: section });
        router.push("/arsip", { scroll: false });
      }
      router.refresh();
    } catch {
      setActionError("Network error while deleting entry.");
    } finally {
      setDeletingId(null);
    }
  };

  const getFolderEntriesCount = (folderId: FolderId): number => {
    if (folderId === "works") return works.length;
    if (folderId === "experience") return experiences.length;
    return communities.length;
  };

  const rowClass = (isActive: boolean, nested = false) =>
    `min-h-[44px] w-full ${
      nested ? "pl-[64px] pr-4" : "px-4"
    } rounded-none flex items-center gap-2.5 text-[14px] text-left transition-colors cursor-pointer focus-visible:outline-offset-[-2px] ${
      isActive
        ? "bg-[#FFF0E5] border-y border-[#FF5500]/20 text-[#E04800] font-medium"
        : "border-y border-transparent text-[#111111] hover:bg-[#111111]/[0.045]"
    }`;

  const renderSidebarContent = (isMobileDrawer: boolean) => (
    <div className="h-full flex flex-col bg-gradient-to-b from-[#F7F7F7] via-[#F4F4F4] to-[#EFEFEF] border-r border-[#111111]/10 select-none">
      {isMobileDrawer && (
        <div className="shrink-0 px-3 pt-3 flex justify-end">
          <button
            type="button"
            onClick={() => {
              setMobileSidebarOpen(false);
              mobileOpenBtnRef.current?.focus();
            }}
            aria-label="Close folder list"
            className="min-h-[44px] min-w-[44px] inline-flex items-center justify-center rounded-[8px] border border-[#111111]/15 bg-[#FFFFFF] hover:bg-[#F5F5F5] text-[#111111] transition-colors cursor-pointer shrink-0 focus-visible:outline-offset-[-2px]"
          >
            <Sidebar size={18} color="#111111" trigger="parent" />
          </button>
        </div>
      )}

      {/* Collapsible Folder Tree */}
      <nav
        aria-label="Archive folders"
        className={`flex-1 overflow-y-auto px-0 pb-3 space-y-0.5 ${
          isMobileDrawer ? "pt-2" : "pt-5"
        }`}
      >
        <Link
          href="/"
          onClick={(event) => {
            if (!confirmLeaveEditor()) {
              event.preventDefault();
              return;
            }
            setMobileSidebarOpen(false);
          }}
          className={`${rowClass(false)} relative z-10`}
        >
          <Home size={18} color="#FF5500" trigger="parent" />
          <span className="truncate min-w-0">Home</span>
        </Link>

        <Link
          href="/profil"
          onClick={(event) => {
            if (!confirmLeaveEditor()) {
              event.preventDefault();
              return;
            }
            setMobileSidebarOpen(false);
          }}
          className={`${rowClass(false)} relative z-10`}
        >
          <UserRound size={18} color="#FF5500" trigger="parent" />
          <span className="truncate min-w-0">Profil</span>
        </Link>

        {FOLDER_ORDER.map((folderId) => {
          const isOpen = expandedFolder === folderId;
          const isFolderSelected =
            currentNode.kind === "folder" && currentNode.folderId === folderId;

          return (
            <div key={folderId}>
              <div
                className={`relative z-10 flex items-center border-y transition-colors ${
                  isFolderSelected
                    ? "bg-[#FFF0E5] border-[#FF5500]/20 text-[#E04800]"
                    : "border-transparent text-[#111111] hover:bg-[#111111]/[0.045]"
                }`}
              >
                <button
                  type="button"
                  aria-expanded={isOpen}
                  aria-controls={`folder-panel-${folderId}-${isMobileDrawer ? "mobile" : "desktop"}`}
                  aria-current={isFolderSelected ? "page" : undefined}
                  onClick={() => handleFolderClick(folderId)}
                  className={`flex-1 min-w-0 min-h-[44px] pl-4 ${
                    isDev ? "pr-2" : "pr-4"
                  } flex items-center gap-2.5 text-[14px] text-left cursor-pointer focus-visible:outline-offset-[-2px] ${
                    isFolderSelected ? "font-medium" : ""
                  }`}
                >
                  <FolderChevron expanded={isOpen} />
                  {isOpen ? (
                    <FolderOpen size={18} color="#FF5500" trigger="parent" />
                  ) : (
                    <Folder size={18} color="#FF5500" trigger="parent" />
                  )}
                  <span className="font-medium truncate min-w-0">
                    {FOLDER_LABELS[folderId]}
                  </span>
                </button>

                {isDev && (
                  <button
                    type="button"
                    disabled={creatingSection !== null}
                    onClick={() => void handleCreateEntry(folderId)}
                    aria-label={`Add new ${FOLDER_LABELS[folderId]} entry`}
                    title={`Add new ${FOLDER_LABELS[folderId]} entry`}
                    className="print:hidden min-h-[34px] min-w-[34px] mr-2 rounded-[6px] inline-flex items-center justify-center text-[#666666] hover:text-[#FF5500] hover:bg-[#111111]/[0.07] disabled:opacity-40 transition-colors cursor-pointer shrink-0 focus-visible:outline-offset-[-2px]"
                  >
                    <PlusIcon />
                  </button>
                )}
              </div>

              <AnimatePresence initial={false}>
                {isOpen && (
                  <motion.div
                    key={`folder-panel-wrap-${folderId}-${isMobileDrawer ? "mobile" : "desktop"}`}
                    initial={{ height: 0 }}
                    animate={{ height: "auto" }}
                    exit={{ height: 0 }}
                    transition={folderSlideTransition}
                    className="relative z-0 overflow-hidden"
                  >
                    <motion.ul
                      id={`folder-panel-${folderId}-${isMobileDrawer ? "mobile" : "desktop"}`}
                      initial={{ y: "-100%" }}
                      animate={{ y: "0%" }}
                      exit={{ y: "-100%" }}
                      transition={folderSlideTransition}
                      className="will-change-transform"
                    >
                      {folderId === "works" &&
                        works.map((item, idx) => {
                          const active =
                            currentNode.kind === "work" &&
                            currentNode.id === item.id;
                          return (
                            <li
                              key={item.id}
                              className="relative py-[1px]"
                            >
                              <TreeBranchLine isLast={idx === works.length - 1} />
                              <button
                                type="button"
                                aria-current={active ? "page" : undefined}
                                onClick={() =>
                                  navigate({ kind: "work", id: item.id })
                                }
                                className={rowClass(active, true)}
                              >
                                <WorkCategoryIcon category={item.category} />
                                <span className="truncate min-w-0">
                                  {item.title}
                                </span>
                              </button>
                            </li>
                          );
                        })}

                      {folderId === "experience" &&
                        experiences.map((entry, idx) => {
                          const active =
                            currentNode.kind === "experience" &&
                            currentNode.id === entry.id;
                          return (
                            <li
                              key={entry.id}
                              className="relative py-[1px]"
                            >
                              <TreeBranchLine
                                isLast={idx === experiences.length - 1}
                              />
                              <button
                                type="button"
                                aria-current={active ? "page" : undefined}
                                onClick={() =>
                                  navigate({ kind: "experience", id: entry.id })
                                }
                                className={rowClass(active, true)}
                              >
                                <Briefcase
                                  size={17}
                                  color="#FF5500"
                                  trigger="parent"
                                />
                                <span className="truncate min-w-0">
                                  {entry.role}
                                </span>
                              </button>
                            </li>
                          );
                        })}

                      {folderId === "community" &&
                        communities.map((entry, idx) => {
                          const active =
                            currentNode.kind === "community" &&
                            currentNode.id === entry.id;
                          return (
                            <li
                              key={entry.id}
                              className="relative py-[1px]"
                            >
                              <TreeBranchLine
                                isLast={idx === communities.length - 1}
                              />
                              <button
                                type="button"
                                aria-current={active ? "page" : undefined}
                                onClick={() =>
                                  navigate({ kind: "community", id: entry.id })
                                }
                                className={rowClass(active, true)}
                              >
                                <Users
                                  size={17}
                                  color="#FF5500"
                                  trigger="parent"
                                />
                                <span className="truncate min-w-0">
                                  {entry.role}
                                </span>
                              </button>
                            </li>
                          );
                        })}

                      {getFolderEntriesCount(folderId) === 0 && (
                        <li className="relative py-[1px] pl-[54px]">
                          <TreeBranchLine isLast />
                          <span className="block pl-2.5 pr-4 py-2 text-[14px] text-[#666666]">
                            Empty folder
                          </span>
                        </li>
                      )}
                    </motion.ul>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          );
        })}
      </nav>

      {/* Bottom Dev-Only Destination Link */}
      {isDev && (
        <div className="print:hidden shrink-0 border-t border-[#111111]/10 py-2 px-0 space-y-0.5">
          <Link
            href="/admin/editor"
            className="min-h-[44px] w-full px-4 rounded-none flex items-center gap-2.5 text-[14px] text-[#111111] hover:bg-[#111111]/[0.045] transition-colors focus-visible:outline-offset-[-2px]"
          >
            <Pencil size={17} color="#FF5500" trigger="parent" />
            <span className="truncate min-w-0">Sticker Editor</span>
          </Link>
        </div>
      )}
    </div>
  );

  const renderMissingState = () => (
    <div className="space-y-6">
      <h1 className="font-display text-2xl sm:text-[32px] font-medium tracking-tight text-[#111111] leading-snug">
        Entry not found
      </h1>
      <p className="text-[15px] sm:text-[16px] text-[#666666] leading-[1.7]">
        This entry could not be found in the archive.
      </p>
      <button
        type="button"
        onClick={() => navigate({ kind: "folder", folderId: "works" })}
        className="min-h-[44px] px-4 rounded-none border border-[#111111]/20 hover:border-[#111111] bg-[#FFFFFF] text-[14px] font-medium text-[#111111] transition-colors cursor-pointer"
      >
        Return to Works
      </button>
    </div>
  );

  const findLinkedSticker = (
    section: FolderId,
    id: string
  ): CanvasSticker | undefined =>
    stickers.find(
      (s) => s.linkedEntry?.section === section && s.linkedEntry.id === id
    );

  const renderExperienceFile = (
    section: "experience" | "community",
    entry: ExperienceEntry | undefined
  ) => {
    if (!entry) return renderMissingState();

    const metaParts = [entry.organization, entry.location, entry.period]
      .filter(Boolean)
      .join(", ");
    const entryBlocks = archivePages[entry.id]?.blocks ?? [];
    const linkedSticker = findLinkedSticker(section, entry.id);

    return (
      <div className="space-y-8">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2 min-w-0">
            <h1 className="font-display text-2xl sm:text-[32px] font-medium tracking-tight text-[#111111] leading-snug">
              {entry.role}
            </h1>
            {metaParts && (
              <p className="text-[15px] text-[#666666] leading-relaxed">
                {metaParts}
              </p>
            )}
          </div>

          {isDev && !isEditingCurrent && (
            <div className="print:hidden flex items-center gap-2 shrink-0">
              {linkedSticker && (
                <Link
                  href={`/admin/editor?sticker=${encodeURIComponent(linkedSticker.id)}`}
                  className="min-h-[40px] px-3.5 rounded-none border border-[#111111]/20 hover:border-[#111111] bg-[#F5F5F5]/75 hover:bg-[#F5F5F5] text-[#111111] inline-flex items-center gap-2 text-[13px] font-medium transition-colors"
                >
                  <Layers size={15} color="#FF5500" trigger="parent" />
                  <span>Edit Sticker</span>
                </Link>
              )}
              <button
                type="button"
                onClick={() => {
                  setEditorDirty(false);
                  setEditingTarget({ section, id: entry.id });
                }}
                className="min-h-[40px] px-3.5 rounded-[8px] border border-[#111111]/20 hover:border-[#111111] bg-[#F5F5F5]/75 hover:bg-[#F5F5F5] text-[#111111] inline-flex items-center gap-2 text-[13px] font-medium transition-colors cursor-pointer"
              >
                <Pencil size={15} color="#FF5500" trigger="parent" />
                <span>Edit Page</span>
              </button>
              <button
                type="button"
                disabled={deletingId === entry.id}
                onClick={() =>
                  void handleDeleteEntry(section, entry.id, entry.role)
                }
                aria-label={`Delete ${entry.role}`}
                title="Delete entry"
                className="min-h-[40px] min-w-[40px] px-2.5 rounded-[8px] border border-[#111111]/15 hover:border-[#FF5500] hover:bg-[#FFF0E5]/60 text-[#E04800] inline-flex items-center justify-center transition-colors cursor-pointer disabled:opacity-40"
              >
                <Trash size={15} color="#E04800" trigger="parent" />
              </button>
            </div>
          )}
        </div>

        {isEditingCurrent ? (
          <ArchiveBlockEditor
            key={`${section}-${entry.id}`}
            target={{ section, entry }}
            initialBlocks={entryBlocks}
            onSaved={({ entry: savedEntry, page }) => {
              const updated = savedEntry as ExperienceEntry;
              if (section === "experience") {
                setExperiences((prev) =>
                  prev.map((item) => (item.id === updated.id ? updated : item))
                );
              } else {
                setCommunities((prev) =>
                  prev.map((item) => (item.id === updated.id ? updated : item))
                );
              }
              setArchivePages((prev) => ({
                ...prev,
                [updated.id]: page,
              }));
              router.refresh();
            }}
            onDelete={() => handleDeleteEntry(section, entry.id, entry.role)}
            onClose={() => {
              setEditingTarget(null);
              setEditorDirty(false);
            }}
            onDirtyChange={setEditorDirty}
          />
        ) : (
          <>
            {entry.summary && (
              <p className="text-[15px] sm:text-[16px] text-[#111111] leading-[1.75]">
                {entry.summary}
              </p>
            )}

            {entryBlocks.length > 0 ? (
              <ArchiveBlockRenderer blocks={entryBlocks} />
            ) : (
              isDev && (
                <div className="print:hidden rounded-[10px] border border-dashed border-[#111111]/25 bg-[#F5F5F5]/40 p-6 text-center space-y-2">
                  <p className="text-sm text-[#666666]">
                    No editorial blocks on this page yet.
                  </p>
                  <button
                    type="button"
                    onClick={() => setEditingTarget({ section, id: entry.id })}
                    className="min-h-[38px] px-3.5 rounded-[8px] border border-[#111111]/20 hover:border-[#111111] bg-[#FFFFFF] text-xs font-medium text-[#111111] cursor-pointer transition-colors"
                  >
                    Start Writing in Edit Page
                  </button>
                </div>
              )
            )}

            {entry.bullets && entry.bullets.length > 0 && (
              <ul className="list-none space-y-2.5 border-t border-[#111111]/10 pt-5 text-[15px] text-[#111111] leading-[1.7]">
                {entry.bullets.map((bullet) => (
                  <li key={bullet}>{bullet}</li>
                ))}
              </ul>
            )}
          </>
        )}
      </div>
    );
  };

  const renderReadingPane = () => {
    if (currentNode.kind === "folder") {
      return (
        <div className="min-h-[50vh] flex items-center">
          <h1 className="font-display text-5xl sm:text-6xl md:text-7xl lg:text-8xl font-black tracking-tight text-[#A3A3A3] leading-[0.95] select-none">
            select an entry
          </h1>
        </div>
      );
    }

    if (false && currentNode.kind === "folder") {
      const folderId = currentNode.folderId;
      const folderTitle = FOLDER_LABELS[folderId];
      const count = getFolderEntriesCount(folderId);

      return (
        <div className="space-y-8">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <h1 className="font-display text-2xl sm:text-[32px] font-medium tracking-tight text-[#111111] leading-snug">
              {folderTitle}
            </h1>

            {isDev && (
              <button
                type="button"
                disabled={creatingSection !== null}
                onClick={() => void handleCreateEntry(folderId)}
                className="print:hidden min-h-[40px] px-3.5 rounded-[8px] border border-[#111111]/20 hover:border-[#111111] bg-[#F5F5F5]/75 hover:bg-[#F5F5F5] text-[#111111] inline-flex items-center gap-2 text-[13px] font-medium transition-colors cursor-pointer disabled:opacity-40"
              >
                <PlusIcon />
                <span>
                  {creatingSection === folderId
                    ? "Creating..."
                    : `New ${folderTitle} Entry`}
                </span>
              </button>
            )}
          </div>

          {count === 0 ? (
            <div className="space-y-5">
              <p className="text-[15px] sm:text-[16px] text-[#666666] leading-[1.7]">
                No entries in this folder yet.
              </p>
              <Link
                href="/"
                onClick={(event) => {
                  if (!confirmLeaveEditor()) {
                    event.preventDefault();
                    return;
                  }
                  setMobileSidebarOpen(false);
                }}
                className="inline-flex items-center min-h-[44px] px-4 rounded-none border border-[#111111]/20 hover:border-[#111111] bg-[#FFFFFF] text-[14px] font-medium text-[#111111] transition-colors"
              >
                Return to Home
              </Link>
            </div>
          ) : (
            <ul className="divide-y divide-[#111111]/10 border-t border-[#111111]/10">
              {folderId === "works" &&
                works.map((item) => (
                  <li key={item.id} className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => navigate({ kind: "work", id: item.id })}
                      className="flex-1 min-w-0 min-h-[48px] py-3 px-2 -ml-2 rounded-[8px] hover:bg-[#F5F5F5]/70 flex items-center justify-between gap-4 text-left transition-colors cursor-pointer"
                    >
                      <span className="flex items-center gap-3 min-w-0">
                        <WorkCategoryIcon category={item.category} size={18} />
                        <span className="text-[15px] sm:text-[16px] text-[#111111] truncate">
                          {item.title}
                        </span>
                      </span>
                      <span className="text-[15px] text-[#666666] shrink-0">
                        {item.year}
                      </span>
                    </button>

                    {isDev && (
                      <button
                        type="button"
                        disabled={deletingId === item.id}
                        onClick={() =>
                          void handleDeleteEntry("works", item.id, item.title)
                        }
                        aria-label={`Delete ${item.title}`}
                        title={`Delete ${item.title}`}
                        className="print:hidden min-h-[36px] min-w-[36px] rounded-[6px] border border-transparent hover:border-[#FF5500]/40 hover:bg-[#FFF0E5]/60 text-[#E04800] inline-flex items-center justify-center transition-colors cursor-pointer shrink-0 disabled:opacity-40"
                      >
                        <Trash size={15} color="#E04800" trigger="parent" />
                      </button>
                    )}
                  </li>
                ))}

              {folderId === "experience" &&
                experiences.map((entry) => (
                  <li key={entry.id} className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        navigate({ kind: "experience", id: entry.id })
                      }
                      className="flex-1 min-w-0 min-h-[48px] py-3 px-2 -ml-2 rounded-[8px] hover:bg-[#F5F5F5]/70 flex items-center justify-between gap-4 text-left transition-colors cursor-pointer"
                    >
                      <span className="flex items-center gap-3 min-w-0">
                        <Briefcase size={18} color="#FF5500" trigger="parent" />
                        <span className="text-[15px] sm:text-[16px] text-[#111111] truncate">
                          {entry.role}
                        </span>
                      </span>
                      <span className="text-[15px] text-[#666666] shrink-0">
                        {entry.period}
                      </span>
                    </button>

                    {isDev && (
                      <button
                        type="button"
                        disabled={deletingId === entry.id}
                        onClick={() =>
                          void handleDeleteEntry(
                            "experience",
                            entry.id,
                            entry.role
                          )
                        }
                        aria-label={`Delete ${entry.role}`}
                        title={`Delete ${entry.role}`}
                        className="print:hidden min-h-[36px] min-w-[36px] rounded-[6px] border border-transparent hover:border-[#FF5500]/40 hover:bg-[#FFF0E5]/60 text-[#E04800] inline-flex items-center justify-center transition-colors cursor-pointer shrink-0 disabled:opacity-40"
                      >
                        <Trash size={15} color="#E04800" trigger="parent" />
                      </button>
                    )}
                  </li>
                ))}

              {folderId === "community" &&
                communities.map((entry) => (
                  <li key={entry.id} className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        navigate({ kind: "community", id: entry.id })
                      }
                      className="flex-1 min-w-0 min-h-[48px] py-3 px-2 -ml-2 rounded-[8px] hover:bg-[#F5F5F5]/70 flex items-center justify-between gap-4 text-left transition-colors cursor-pointer"
                    >
                      <span className="flex items-center gap-3 min-w-0">
                        <Users size={18} color="#FF5500" trigger="parent" />
                        <span className="text-[15px] sm:text-[16px] text-[#111111] truncate">
                          {entry.role}
                        </span>
                      </span>
                      <span className="text-[15px] text-[#666666] shrink-0">
                        {entry.period}
                      </span>
                    </button>

                    {isDev && (
                      <button
                        type="button"
                        disabled={deletingId === entry.id}
                        onClick={() =>
                          void handleDeleteEntry(
                            "community",
                            entry.id,
                            entry.role
                          )
                        }
                        aria-label={`Delete ${entry.role}`}
                        title={`Delete ${entry.role}`}
                        className="print:hidden min-h-[36px] min-w-[36px] rounded-[6px] border border-transparent hover:border-[#FF5500]/40 hover:bg-[#FFF0E5]/60 text-[#E04800] inline-flex items-center justify-center transition-colors cursor-pointer shrink-0 disabled:opacity-40"
                      >
                        <Trash size={15} color="#E04800" trigger="parent" />
                      </button>
                    )}
                  </li>
                ))}
            </ul>
          )}
        </div>
      );
    }

    if (currentNode.kind === "work") {
      const item = works.find((s) => s.id === currentNode.id);
      if (!item) return renderMissingState();

      const workBlocks = archivePages[item.id]?.blocks ?? [];
      const linkedSticker = findLinkedSticker("works", item.id);

      return (
        <div className="space-y-8">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="space-y-2 min-w-0">
              <h1 className="font-display text-2xl sm:text-[32px] font-medium tracking-tight text-[#111111] leading-snug">
                {item.title}
              </h1>
              <p className="text-[15px] text-[#666666] leading-relaxed">
                {[item.category, item.role, item.year]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            </div>

            {isDev && !isEditingCurrent && (
              <div className="print:hidden flex items-center gap-2 shrink-0">
                {linkedSticker && (
                  <Link
                    href={`/admin/editor?sticker=${encodeURIComponent(linkedSticker.id)}`}
                    className="min-h-[40px] px-3.5 rounded-none border border-[#111111]/20 hover:border-[#111111] bg-[#F5F5F5]/75 hover:bg-[#F5F5F5] text-[#111111] inline-flex items-center gap-2 text-[13px] font-medium transition-colors"
                  >
                    <Layers size={15} color="#FF5500" trigger="parent" />
                    <span>Edit Sticker</span>
                  </Link>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setEditorDirty(false);
                    setEditingTarget({ section: "works", id: item.id });
                  }}
                  className="min-h-[40px] px-3.5 rounded-[8px] border border-[#111111]/20 hover:border-[#111111] bg-[#F5F5F5]/75 hover:bg-[#F5F5F5] text-[#111111] inline-flex items-center gap-2 text-[13px] font-medium transition-colors cursor-pointer"
                >
                  <Pencil size={15} color="#FF5500" trigger="parent" />
                  <span>Edit Page</span>
                </button>
                <button
                  type="button"
                  disabled={deletingId === item.id}
                  onClick={() =>
                    void handleDeleteEntry("works", item.id, item.title)
                  }
                  aria-label={`Delete ${item.title}`}
                  title="Delete entry"
                  className="min-h-[40px] min-w-[40px] px-2.5 rounded-[8px] border border-[#111111]/15 hover:border-[#FF5500] hover:bg-[#FFF0E5]/60 text-[#E04800] inline-flex items-center justify-center transition-colors cursor-pointer disabled:opacity-40"
                >
                  <Trash size={15} color="#E04800" trigger="parent" />
                </button>
              </div>
            )}
          </div>

          {isEditingCurrent ? (
            <ArchiveBlockEditor
              key={`works-${item.id}`}
              target={{ section: "works", entry: item }}
              initialBlocks={workBlocks}
              onSaved={({ entry: savedEntry, page }) => {
                const updated = savedEntry as WorkEntry;
                setWorks((prev) =>
                  prev.map((w) => (w.id === updated.id ? updated : w))
                );
                setArchivePages((prev) => ({
                  ...prev,
                  [updated.id]: page,
                }));
                router.refresh();
              }}
              onDelete={() => handleDeleteEntry("works", item.id, item.title)}
              onClose={() => {
                setEditingTarget(null);
                setEditorDirty(false);
              }}
              onDirtyChange={setEditorDirty}
            />
          ) : (
            <>
              {item.summary && (
                <p className="text-[15px] sm:text-[16px] text-[#111111] leading-[1.75]">
                  {item.summary}
                </p>
              )}

              {workBlocks.length > 0 ? (
                <ArchiveBlockRenderer blocks={workBlocks} />
              ) : (
                isDev && (
                  <div className="print:hidden rounded-[10px] border border-dashed border-[#111111]/25 bg-[#F5F5F5]/40 p-6 text-center space-y-2">
                    <p className="text-sm text-[#666666]">
                      No editorial blocks on this page yet.
                    </p>
                    <button
                      type="button"
                      onClick={() =>
                        setEditingTarget({ section: "works", id: item.id })
                      }
                      className="min-h-[38px] px-3.5 rounded-[8px] border border-[#111111]/20 hover:border-[#111111] bg-[#FFFFFF] text-xs font-medium text-[#111111] cursor-pointer transition-colors"
                    >
                      Start Writing in Edit Page
                    </button>
                  </div>
                )
              )}

              {(item.deliverables.length > 0 ||
                item.tools.length > 0 ||
                Boolean(item.externalUrl)) && (
                <div className="border-t border-[#111111]/10 pt-6 space-y-4">
                  {item.deliverables.length > 0 && (
                    <div className="space-y-1.5">
                      <p className="font-mono text-[11px] uppercase tracking-wider text-[#666666]">
                        Deliverables
                      </p>
                      <ul className="list-none space-y-1.5 text-[14px] text-[#111111] leading-[1.65]">
                        {item.deliverables.map((deliverable) => (
                          <li key={deliverable}>{deliverable}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {item.tools.length > 0 && (
                    <div className="space-y-1.5">
                      <p className="font-mono text-[11px] uppercase tracking-wider text-[#666666]">
                        Tools
                      </p>
                      <p className="text-[14px] text-[#666666] leading-relaxed">
                        {item.tools.join(", ")}
                      </p>
                    </div>
                  )}

                  {item.externalUrl && (
                    <div className="pt-1">
                      <a
                        href={item.externalUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="min-h-[44px] px-4 rounded-[8px] border border-[#111111]/20 hover:border-[#111111] bg-[#FFFFFF] text-[#111111] inline-flex items-center gap-2 text-[14px] font-medium transition-colors"
                      >
                        <ExternalLink
                          size={17}
                          color="#111111"
                          trigger="parent"
                        />
                        <span>Visit Link</span>
                      </a>
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      );
    }

    if (currentNode.kind === "experience") {
      return renderExperienceFile(
        "experience",
        experiences.find((entry) => entry.id === currentNode.id)
      );
    }

    return renderExperienceFile(
      "community",
      communities.find((entry) => entry.id === currentNode.id)
    );
  };

  const isEntryView =
    currentNode.kind === "work" ||
    currentNode.kind === "experience" ||
    currentNode.kind === "community";

  return (
    <>
      {/* Interactive File-App Shell */}
      <div className="print:hidden relative min-h-[100dvh] md:h-[100dvh] flex bg-[#F5F5F5] text-[#111111] overflow-x-hidden">
        {/* Desktop & Tablet Sidebar */}
        <motion.aside
          initial={{ x: "-100%" }}
          animate={{ x: "0%" }}
          transition={sidebarEnterTransition}
          className="hidden md:block relative z-20 md:w-[228px] lg:w-[272px] shrink-0 h-full will-change-transform"
        >
          {renderSidebarContent(false)}
        </motion.aside>

        {/* Mobile Slide-Over Sidebar Drawer */}
        {mobileSidebarOpen && (
          <div className="fixed inset-0 z-50 flex md:hidden">
            <div
              className="fixed inset-0 bg-[#111111]/25"
              aria-hidden="true"
              onClick={() => {
                setMobileSidebarOpen(false);
                mobileOpenBtnRef.current?.focus();
              }}
            />
            <aside
              role="dialog"
              aria-modal="true"
              aria-label="Archive navigation"
              className="relative z-10 w-[272px] max-w-[85vw] h-full shadow-[8px_0_24px_rgba(27,25,23,0.12)]"
            >
              {renderSidebarContent(true)}
            </aside>
          </div>
        )}

        {/* Right Reading Workspace */}
        <AnimatePresence mode="wait">
          <motion.main
            key={entryKey}
            initial={{ x: "-100%" }}
            animate={{ x: "0%" }}
            exit={{ x: "-100%" }}
            transition={entrySlideTransition}
            className="relative z-10 flex-1 min-w-0 overflow-y-auto desk-surface bg-local shadow-[1px_0_0_rgba(27,25,23,0.12)] will-change-transform"
          >
          <div
            className={`${
              isEntryView ? "max-w-2xl" : "max-w-xl"
            } px-6 sm:px-10 md:px-14 lg:px-24 py-8 sm:py-14 md:py-16 lg:py-24`}
          >
            <div className="md:hidden mb-8">
              <button
                ref={mobileOpenBtnRef}
                type="button"
                onClick={() => setMobileSidebarOpen(true)}
                aria-label="Open folder list"
                className="min-h-[44px] px-3.5 rounded-[8px] border border-[#111111]/15 bg-[#F5F5F5]/75 hover:bg-[#F5F5F5] text-[#111111] inline-flex items-center gap-2 text-[14px] font-medium transition-colors cursor-pointer"
              >
                <Sidebar size={17} color="#FF5500" trigger="parent" />
                <span>Folders</span>
              </button>
            </div>

            {actionError && (
              <div
                role="alert"
                className="mb-6 rounded-[10px] border border-[#FF5500]/40 bg-[#FFF0E5] px-4 py-3 text-xs sm:text-sm text-[#E04800] flex items-center justify-between gap-3"
              >
                <span>{actionError}</span>
                <button
                  type="button"
                  onClick={() => setActionError(null)}
                  className="text-xs font-medium hover:text-[#111111] cursor-pointer shrink-0"
                >
                  Dismiss
                </button>
              </div>
            )}

            {renderReadingPane()}
          </div>
          </motion.main>
        </AnimatePresence>
      </div>

      {/* Print-Only ATS Document */}
      <article className="hidden print:block max-w-4xl mx-auto bg-white text-[#111111] space-y-8 p-4">
        <header className="space-y-3 border-b border-[#111111]/15 pb-6">
          <h1 className="font-display text-3xl font-semibold text-[#111111]">
            {profile.brandName}
          </h1>
          <p className="text-[16px] text-[#111111]">{profile.headline}</p>
          <p className="text-[14px] text-[#666666]">
            {profile.location} / {profile.email} / {profile.availability}
          </p>
          <p className="text-[15px] text-[#111111] leading-relaxed">
            {profile.bio}
          </p>
          <p className="text-[14px] text-[#666666]">
            Capabilities: {profile.capabilities.join(", ")}
          </p>
        </header>

        <section className="space-y-4">
          <h2 className="font-display text-xl font-semibold text-[#111111]">
            Works
          </h2>
          <ol className="space-y-4">
            {works.map((item) => (
              <li
                key={item.id}
                className="print-avoid-break pb-4 border-b border-[#111111]/10 last:border-b-0 space-y-1.5"
              >
                <div className="flex items-baseline justify-between gap-4">
                  <h3 className="font-display text-[16px] font-semibold text-[#111111]">
                    {item.title}
                  </h3>
                  <span className="text-[14px] text-[#666666]">
                    {item.year}
                  </span>
                </div>
                {item.role && (
                  <p className="text-[14px] text-[#666666]">{item.role}</p>
                )}
                {item.summary && (
                  <p className="text-[15px] text-[#111111] leading-relaxed">
                    {item.summary}
                  </p>
                )}
                {item.deliverables.length > 0 && (
                  <p className="text-[14px] text-[#666666]">
                    Deliverables: {item.deliverables.join("; ")}
                  </p>
                )}
                {item.tools.length > 0 && (
                  <p className="text-[14px] text-[#666666]">
                    Tools: {item.tools.join(", ")}
                  </p>
                )}
              </li>
            ))}
          </ol>
        </section>

        <section className="space-y-4">
          <h2 className="font-display text-xl font-semibold text-[#111111]">
            Experience
          </h2>
          <ol className="space-y-4">
            {experiences.map((entry) => (
              <li
                key={entry.id}
                className="print-avoid-break pb-4 border-b border-[#111111]/10 last:border-b-0 space-y-1.5"
              >
                <div className="flex items-baseline justify-between gap-4">
                  <h3 className="font-display text-[16px] font-semibold text-[#111111]">
                    {entry.role}
                  </h3>
                  <span className="text-[14px] text-[#666666]">
                    {entry.period}
                  </span>
                </div>
                <p className="text-[14px] text-[#666666]">
                  {entry.organization}
                  {entry.location ? `, ${entry.location}` : ""}
                </p>
                <p className="text-[15px] text-[#111111] leading-relaxed">
                  {entry.summary}
                </p>
              </li>
            ))}
          </ol>
        </section>

        <section className="space-y-4">
          <h2 className="font-display text-xl font-semibold text-[#111111]">
            Community
          </h2>
          <ol className="space-y-4">
            {communities.map((entry) => (
              <li
                key={entry.id}
                className="print-avoid-break pb-4 border-b border-[#111111]/10 last:border-b-0 space-y-1.5"
              >
                <div className="flex items-baseline justify-between gap-4">
                  <h3 className="font-display text-[16px] font-semibold text-[#111111]">
                    {entry.role}
                  </h3>
                  <span className="text-[14px] text-[#666666]">
                    {entry.period}
                  </span>
                </div>
                <p className="text-[14px] text-[#666666]">
                  {entry.organization}
                  {entry.location ? `, ${entry.location}` : ""}
                </p>
                <p className="text-[15px] text-[#111111] leading-relaxed">
                  {entry.summary}
                </p>
                {entry.bullets && entry.bullets.length > 0 && (
                  <ul className="list-none space-y-1 text-[14px] text-[#111111]">
                    {entry.bullets.map((bullet) => (
                      <li key={bullet}>{bullet}</li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ol>
        </section>
      </article>
    </>
  );
}
