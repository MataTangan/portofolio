"use client";

import { useState } from "react";
import Link from "next/link";
import {
  PROJECT_CATEGORIES,
  type CanvasSticker,
  type ProjectCategory,
  type WorkEntry,
} from "@/data/portfolio";
import { isSvgUrl } from "@/lib/inlineSvg";
import { SHAPE_LABELS } from "@/lib/stickerShapes";
import InlineSvgSticker from "./InlineSvgSticker";
import { StickerGraphic } from "./StickerItem";

interface ProjectsDirectoryProps {
  works: WorkEntry[];
  stickers: CanvasSticker[];
}

const CATEGORIES: ("All" | ProjectCategory)[] = ["All", ...PROJECT_CATEGORIES];

function SpecimenPreview({
  item,
  sticker,
}: {
  item: WorkEntry;
  sticker?: CanvasSticker;
}) {
  if (!sticker) {
    return (
      <div className="w-full h-full min-h-[210px] p-6 flex items-center justify-center desk-surface overflow-hidden">
        <div className="w-full max-w-[260px] rounded-none border border-[#111111]/20 bg-[#FFFFFF] p-4 space-y-2.5 shadow-[0_2px_0_rgba(27,25,23,0.12)]">
          <div className="flex items-center justify-between gap-2 font-mono text-[11px] text-[#666666] border-b border-dashed border-[#111111]/20 pb-2">
            <span>Piece {item.index}</span>
            <span>
              {item.category} · {item.year}
            </span>
          </div>
          <p className="font-display text-lg font-semibold text-[#111111] leading-snug tracking-tight">
            {item.title}
          </p>
          {item.subtitle && (
            <p className="text-xs text-[#666666] leading-snug">
              {item.subtitle}
            </p>
          )}
        </div>
      </div>
    );
  }

  if (sticker.imageUrl) {
    if (sticker.shape === "cutout") {
      return (
        <div className="w-full h-full min-h-[210px] p-6 flex items-center justify-center desk-surface overflow-hidden">
          {isSvgUrl(sticker.imageUrl) ? (
            <InlineSvgSticker
              url={sticker.imageUrl}
              width={220}
              alt={item.title}
              whiteOutline={Boolean(sticker.whiteOutline)}
              outlineWidth={sticker.whiteOutlineWidth}
              className="max-w-full drop-shadow-[0_6px_14px_rgba(27,25,23,0.12)]"
            />
          ) : (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={sticker.imageUrl}
              alt={item.title}
              className="object-contain max-h-48 w-auto mx-auto drop-shadow-[0_6px_14px_rgba(27,25,23,0.12)] block"
            />
          )}
        </div>
      );
    }

    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={sticker.imageUrl}
        alt={item.title}
        className="w-full h-full min-h-[210px] max-h-[260px] object-cover block"
      />
    );
  }

  return (
    <div className="w-full h-full min-h-[220px] p-5 flex items-center justify-center desk-surface overflow-hidden">
      <div
        className="scale-[0.88] sm:scale-95 transition-transform duration-300 group-hover:scale-100"
        style={{
          filter:
            "drop-shadow(0 2px 0 rgba(27,25,23,0.12)) drop-shadow(0 8px 16px rgba(27,25,23,0.08))",
        }}
      >
        <StickerGraphic sticker={sticker} />
      </div>
    </div>
  );
}

export default function ProjectsDirectory({
  works,
  stickers,
}: ProjectsDirectoryProps) {
  const [filterCategory, setFilterCategory] = useState<"All" | ProjectCategory>(
    "All"
  );

  const stickerByWorkId = new Map<string, CanvasSticker>();
  for (const sticker of stickers) {
    if (
      sticker.linkedEntry?.section === "works" &&
      !stickerByWorkId.has(sticker.linkedEntry.id)
    ) {
      stickerByWorkId.set(sticker.linkedEntry.id, sticker);
    }
  }

  const filteredWorks =
    filterCategory === "All"
      ? works
      : works.filter((item) => item.category === filterCategory);

  const getCategoryCount = (category: "All" | ProjectCategory) =>
    category === "All"
      ? works.length
      : works.filter((item) => item.category === category).length;

  return (
    <div className="space-y-8">
      <div
        className="flex flex-wrap gap-2"
        role="tablist"
        aria-label="Filter projects by category"
      >
        {CATEGORIES.map((category) => {
          const active = filterCategory === category;
          const count = getCategoryCount(category);
          return (
            <button
              key={category}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setFilterCategory(category)}
              className={`min-h-[44px] px-4 rounded-lg text-xs sm:text-sm font-medium border transition-colors cursor-pointer ${
                active
                  ? "bg-[#FF5500] border-[#FF5500] text-[#FFFFFF]"
                  : "bg-[#FFFFFF] border-[#111111]/20 hover:border-[#111111] text-[#111111]"
              }`}
            >
              {category} ({count})
            </button>
          );
        })}
      </div>

      {filteredWorks.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#111111]/30 bg-[#FFFFFF] p-10 text-center space-y-4">
          <p className="text-sm font-medium text-[#111111]">
            No pieces in the {filterCategory} category yet.
          </p>
          <button
            type="button"
            onClick={() => setFilterCategory("All")}
            className="min-h-[44px] px-5 rounded-lg bg-[#111111] hover:bg-[#333333] text-[#FFFFFF] text-xs sm:text-sm font-medium transition-colors cursor-pointer"
          >
            Show all pieces
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {filteredWorks.map((item, idx) => {
            const isLead = filterCategory === "All" && idx === 0;
            const sticker = stickerByWorkId.get(item.id);

            return (
              <Link
                key={item.id}
                href={`/arsip?work=${encodeURIComponent(item.id)}`}
                className={`group rounded-xl border border-[#111111]/20 hover:border-[#111111] bg-[#FFFFFF] overflow-hidden transition-colors focus-visible:outline-2 focus-visible:outline-[#FF5500] flex flex-col ${
                  isLead ? "md:col-span-2 md:grid md:grid-cols-12" : ""
                }`}
              >
                <div
                  className={`min-w-0 border-b border-[#111111]/15 ${
                    isLead
                      ? "md:col-span-5 md:border-b-0 md:border-r md:border-[#111111]/15"
                      : ""
                  }`}
                >
                  <SpecimenPreview item={item} sticker={sticker} />
                </div>

                <div
                  className={`p-6 flex flex-col justify-between gap-5 min-w-0 ${
                    isLead ? "md:col-span-7 md:p-8" : "flex-1"
                  }`}
                >
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-[#666666]">
                      <span>
                        Piece {item.index} · {item.category} · {item.year}
                      </span>
                      <span>
                        {sticker
                          ? SHAPE_LABELS[sticker.shape]
                          : "Archive Entry"}
                      </span>
                    </div>

                    <div>
                      <h2 className="font-display text-2xl font-semibold text-[#111111] group-hover:text-[#FF5500] transition-colors tracking-tight">
                        {item.title}
                      </h2>
                      {item.subtitle && (
                        <p className="text-sm text-[#666666] mt-1">
                          {item.subtitle}
                        </p>
                      )}
                    </div>

                    {item.summary && (
                      <p className="text-sm text-[#111111] leading-relaxed line-clamp-3">
                        {item.summary}
                      </p>
                    )}
                  </div>

                  <div className="space-y-3 pt-3 border-t border-[#111111]/10">
                    {item.role && (
                      <p className="font-mono text-xs text-[#666666]">
                        Role: {item.role}
                      </p>
                    )}
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      {item.tools.length > 0 ? (
                        <div className="flex flex-wrap gap-1.5">
                          {item.tools.map((tool) => (
                            <span
                              key={tool}
                              className="px-2.5 py-1 rounded-[6px] text-xs font-medium bg-[#F5F5F5] border border-[#111111]/15 text-[#111111]"
                            >
                              {tool}
                            </span>
                          ))}
                        </div>
                      ) : (
                        <span />
                      )}
                      <span className="text-xs font-medium text-[#FF5500]">
                        Open brief
                      </span>
                    </div>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
