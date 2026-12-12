"use client";

import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  DEFAULT_WHITE_OUTLINE_WIDTH,
  getCachedSvgMarkup,
  loadSvgMarkup,
  prepareInlineSvg,
  syncSvgStickerOutline,
} from "@/lib/inlineSvg";

export const ACTIVE_CONTOUR_FILTER =
  "drop-shadow(1.5px 0 0 #B83B22) drop-shadow(-1.5px 0 0 #B83B22) drop-shadow(0 1.5px 0 #B83B22) drop-shadow(0 -1.5px 0 #B83B22)";

interface InlineSvgStickerProps {
  url: string;
  width: number;
  alt: string;
  isActive?: boolean;
  shapeHitbox?: boolean;
  whiteOutline?: boolean;
  outlineWidth?: number;
  className?: string;
}

export default function InlineSvgSticker({
  url,
  width,
  alt,
  isActive = false,
  shapeHitbox = false,
  whiteOutline = false,
  outlineWidth = DEFAULT_WHITE_OUTLINE_WIDTH,
  className = "",
}: InlineSvgStickerProps) {
  const rawId = useId();
  const scopeId = `svg-${rawId.replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const containerRef = useRef<HTMLDivElement>(null);

  const cachedRaw = getCachedSvgMarkup(url);
  const [loaded, setLoaded] = useState<{
    url: string;
    raw?: string;
    failed?: boolean;
  } | null>(null);

  useEffect(() => {
    if (cachedRaw !== undefined) return;
    let cancelled = false;
    loadSvgMarkup(url)
      .then((raw) => {
        if (!cancelled) {
          setLoaded({ url, raw });
        }
      })
      .catch(() => {
        if (!cancelled) {
          setLoaded({ url, failed: true });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [cachedRaw, url]);

  const rawSvg =
    cachedRaw !== undefined
      ? cachedRaw
      : loaded?.url === url
        ? loaded.raw
        : undefined;
  const failed = loaded?.url === url && Boolean(loaded.failed);

  const preparedMarkup = useMemo(() => {
    if (!rawSvg) return null;
    return prepareInlineSvg(rawSvg, scopeId);
  }, [rawSvg, scopeId]);

  const clampedOutline = whiteOutline
    ? Math.max(0, Math.min(64, outlineWidth))
    : 0;
  const renderedWidth =
    clampedOutline > 0 ? Math.round(width + clampedOutline * 2 + 4) : width;

  useLayoutEffect(() => {
    if (!preparedMarkup) return;
    const svgEl = containerRef.current?.querySelector("svg");
    if (!svgEl) return;
    syncSvgStickerOutline(svgEl, {
      displayWidth: width,
      whiteOutline,
      outlineWidth: clampedOutline,
    });
  }, [preparedMarkup, width, whiteOutline, clampedOutline]);

  if (preparedMarkup) {
    return (
      <div
        ref={containerRef}
        data-svg-scope={scopeId}
        role="img"
        aria-label={alt}
        className={`relative inline-block overflow-visible ${
          shapeHitbox ? "svg-shape-hitbox" : ""
        } ${className}`.trim()}
        style={{
          width: renderedWidth,
          filter: isActive ? ACTIVE_CONTOUR_FILTER : undefined,
        }}
        dangerouslySetInnerHTML={{ __html: preparedMarkup }}
      />
    );
  }

  if (failed) {
    return (
      <div
        className={`rounded-[8px] border border-dashed border-[#1B1917]/30 bg-[#FFFDF9] px-4 py-5 text-center ${className}`.trim()}
        style={{ width }}
      >
        <p className="text-[12px] font-medium text-[#1B1917]">{alt}</p>
        <p className="text-[11px] text-[#57534E] mt-1">SVG failed to load</p>
      </div>
    );
  }

  return (
    <div
      className={`relative inline-block ${className}`.trim()}
      style={{
        width,
        filter: isActive ? ACTIVE_CONTOUR_FILTER : undefined,
      }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={url}
        alt={alt}
        draggable={false}
        className="w-full h-auto block select-none pointer-events-none"
      />
    </div>
  );
}
