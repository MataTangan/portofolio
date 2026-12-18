"use client";

import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { createPortal } from "react-dom";
import {
  animate,
  motion,
  useMotionValue,
  useMotionValueEvent,
  useReducedMotion,
  useSpring,
  useVelocity,
  type MotionValue,
} from "framer-motion";
import type { CanvasSticker } from "@/data/portfolio";
import { DEFAULT_WHITE_OUTLINE_WIDTH, isSvgUrl } from "@/lib/inlineSvg";
import { STICKER_TONES, VECTOR_SHAPES } from "@/lib/stickerShapes";
import {
  extractStickerTooltipColor,
  getCachedStickerTooltipColor,
  getToneTooltipColor,
  type StickerTooltipColor,
} from "@/lib/stickerTooltipColor";
import InlineSvgSticker, { ACTIVE_CONTOUR_FILTER } from "./InlineSvgSticker";

export interface StickerGraphicProps {
  sticker: CanvasSticker;
  isActive?: boolean;
  shapeHitbox?: boolean;
}

/**
 * Renders the die-cut visual body of a sticker without drag wrappers so both
 * the desktop interactive desk and the mobile reflowed grid share one source.
 */
export function StickerGraphic({
  sticker,
  isActive = false,
  shapeHitbox = false,
}: StickerGraphicProps) {
  const tone = STICKER_TONES[sticker.tone];
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const imgFailed = Boolean(sticker.imageUrl) && failedUrl === sticker.imageUrl;
  const rawId = useId();
  const filterId = `diecut-${rawId.replace(/[^a-zA-Z0-9_-]/g, "")}`;

  const activeRing = isActive
    ? "ring-2 ring-[#FF5500] ring-offset-2 ring-offset-[#F5F5F5]"
    : "";

  if (sticker.shape === "cutout") {
    const showImage = Boolean(sticker.imageUrl) && !imgFailed;
    const displayWidth = sticker.width ?? 220;
    const useWhiteOutline = Boolean(sticker.whiteOutline);
    const outlineWidth = sticker.whiteOutlineWidth ?? DEFAULT_WHITE_OUTLINE_WIDTH;
    const useRasterRim =
      sticker.whiteOutline !== undefined
        ? sticker.whiteOutline
        : sticker.dieCutBorder !== false;
    const rasterStdDev = useWhiteOutline
      ? Math.max(1.5, outlineWidth * 0.45)
      : 3.5;

    if (showImage && isSvgUrl(sticker.imageUrl) && sticker.imageUrl) {
      return (
        <InlineSvgSticker
          url={sticker.imageUrl}
          width={displayWidth}
          alt={sticker.title}
          isActive={isActive}
          shapeHitbox={shapeHitbox}
          whiteOutline={useWhiteOutline}
          outlineWidth={outlineWidth}
        />
      );
    }

    if (showImage) {
      return (
        <div
          className={`relative inline-block ${
            isActive
              ? "outline-2 outline-dashed outline-[#FF5500]/80 outline-offset-4 rounded-[8px]"
              : ""
          }`}
          style={{
            width: displayWidth,
            padding: useWhiteOutline
              ? Math.ceil(outlineWidth + 2)
              : useRasterRim
                ? 6
                : 0,
          }}
        >
          {useRasterRim && (
            <svg
              width="0"
              height="0"
              aria-hidden="true"
              style={{ position: "absolute", width: 0, height: 0, pointerEvents: "none" }}
            >
              <defs>
                <filter
                  id={filterId}
                  x="-50%"
                  y="-50%"
                  width="200%"
                  height="200%"
                  colorInterpolationFilters="sRGB"
                >
                  <feGaussianBlur
                    in="SourceAlpha"
                    stdDeviation={rasterStdDev}
                    result="blurred"
                  />
                  <feComponentTransfer in="blurred" result="expanded">
                    <feFuncA type="linear" slope="18" intercept="-2.2" />
                  </feComponentTransfer>
                  <feFlood
                    floodColor={useWhiteOutline ? "#FFFFFF" : "#FFFFFF"}
                    floodOpacity="1"
                    result="rimColor"
                  />
                  <feComposite
                    in="rimColor"
                    in2="expanded"
                    operator="in"
                    result="rim"
                  />
                  <feMorphology
                    in="expanded"
                    operator="dilate"
                    radius="1"
                    result="outerEdgeMask"
                  />
                  <feFlood floodColor="#111111" floodOpacity="0.22" result="edgeColor" />
                  <feComposite
                    in="edgeColor"
                    in2="outerEdgeMask"
                    operator="in"
                    result="edge"
                  />
                  <feMerge>
                    <feMergeNode in="edge" />
                    <feMergeNode in="rim" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
              </defs>
            </svg>
          )}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={sticker.imageUrl}
            alt={sticker.title}
            draggable={false}
            onError={() => setFailedUrl(sticker.imageUrl ?? null)}
            className="w-full h-auto block select-none pointer-events-none"
            style={useRasterRim ? { filter: `url(#${filterId})` } : undefined}
          />
        </div>
      );
    }

    return (
      <div
        className={`rounded-[8px] border border-dashed border-[#111111]/30 bg-[#FFFFFF] px-4 py-5 text-center ${activeRing}`}
        style={{ width: displayWidth }}
      >
        <p className="font-mono text-[10px] uppercase tracking-wider text-[#666666]">
          {sticker.category} · {sticker.year}
        </p>
        <h3 className="font-display text-base font-semibold text-[#111111] mt-1">
          {sticker.title || "Untitled Sticker"}
        </h3>
        <p className="text-[11px] text-[#666666] mt-1">
          No SVG attached
        </p>
      </div>
    );
  }

  if (sticker.shape === "ticket") {
    return (
      <div
        className={`bg-[#FFFFFF] p-[5px] rounded-[12px] border border-[#111111]/20 ${activeRing}`}
        style={{ width: sticker.width ?? 238 }}
      >
        <div
          className="rounded-[8px] border-[1.5px] px-4 py-3.5 flex flex-col gap-2.5"
          style={{
            backgroundColor: tone.bg,
            color: tone.fg,
            borderColor: tone.border,
          }}
        >
          <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
            <span
              className="px-1.5 py-0.5 rounded-[4px] border"
              style={{ borderColor: tone.divider, color: tone.fg }}
            >
              {sticker.index}
            </span>
            <span style={{ color: tone.muted }}>
              {sticker.category} · {sticker.year}
            </span>
          </div>

          <div
            className="border-t border-dashed pt-2.5"
            style={{ borderColor: tone.divider }}
          >
            <h3 className="font-display text-[19px] font-semibold leading-[1.15] tracking-tight">
              {sticker.title}
            </h3>
            {sticker.subtitle && (
              <p
                className="text-xs mt-1 leading-snug"
                style={{ color: tone.muted }}
              >
                {sticker.subtitle}
              </p>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (sticker.shape === "polaroid") {
    const showImage = Boolean(sticker.imageUrl) && !imgFailed;

    return (
      <div
        className={`bg-[#FFFFFF] p-2.5 pb-3.5 rounded-[10px] border-[1.5px] border-[#111111] ${activeRing}`}
        style={{
          width: sticker.width ?? 228,
          backgroundColor: tone.bg,
          color: tone.fg,
        }}
      >
        <div
          className="w-full aspect-[4/3] rounded-[5px] overflow-hidden border relative flex items-center justify-center"
          style={{
            borderColor: tone.divider,
            backgroundColor:
              sticker.tone === "charcoal" ? "#262626" : "#EAEAEA",
          }}
        >
          {showImage ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={sticker.imageUrl}
              alt={sticker.title}
              draggable={false}
              onError={() => setFailedUrl(sticker.imageUrl ?? null)}
              className="w-full h-full object-cover select-none pointer-events-none"
            />
          ) : (
            <div className="w-full h-full p-3 flex flex-col justify-between text-left">
              <div className="flex items-center justify-between">
                <span
                  className="font-mono text-[10px] uppercase tracking-wider"
                  style={{ color: tone.muted }}
                >
                  Plate {sticker.index}
                </span>
                <span
                  className="w-3 h-3 rounded-full border"
                  style={{
                    borderColor: tone.fg,
                    backgroundColor: "#FF5500",
                  }}
                />
              </div>
              <div className="space-y-1.5">
                <div
                  className="h-[1px] w-full"
                  style={{ backgroundColor: tone.divider }}
                />
                <p
                  className="font-display italic text-sm leading-tight"
                  style={{ color: tone.fg }}
                >
                  Specimen Preview
                </p>
                <p
                  className="text-[11px] leading-tight"
                  style={{ color: tone.muted }}
                >
                  Add imageUrl to swap cover
                </p>
              </div>
            </div>
          )}
        </div>

        <div className="pt-2.5 px-0.5 flex items-baseline justify-between gap-2">
          <div className="min-w-0">
            <h3 className="font-display text-[17px] font-semibold leading-tight tracking-tight truncate">
              {sticker.title}
            </h3>
            {sticker.subtitle && (
              <p
                className="text-[11px] truncate mt-0.5"
                style={{ color: tone.muted }}
              >
                {sticker.subtitle}
              </p>
            )}
          </div>
          <span
            className="font-mono text-[11px] shrink-0"
            style={{ color: tone.muted }}
          >
            {sticker.index}
          </span>
        </div>
      </div>
    );
  }

  if (sticker.shape === "starburst" || sticker.shape === "blob" || sticker.shape === "pill") {
    const spec = VECTOR_SHAPES[sticker.shape];
    const isStarburst = sticker.shape === "starburst";
    const isPill = sticker.shape === "pill";
    const targetWidth = sticker.width ?? spec.width;
    const scale = targetWidth / spec.width;

    return (
      <div
        className={`relative inline-block ${
          shapeHitbox ? "svg-shape-hitbox" : ""
        } ${
          !shapeHitbox && isActive
            ? "rounded-[8px] ring-2 ring-[#FF5500] ring-offset-4 ring-offset-[#F5F5F5]"
            : ""
        }`.trim()}
        style={{
          width: Math.round(spec.width * scale),
          height: Math.round(spec.height * scale),
          filter: shapeHitbox && isActive ? ACTIVE_CONTOUR_FILTER : undefined,
        }}
      >
        <div
          className="relative"
          style={{
            width: spec.width,
            height: spec.height,
            transform: scale !== 1 ? `scale(${scale})` : undefined,
            transformOrigin: "top left",
          }}
        >
          <svg
            viewBox={spec.viewBox}
            width={spec.width}
            height={spec.height}
            className="overflow-visible block"
            aria-hidden="true"
          >
            {/* Die-cut white paper rim */}
            <path
              d={spec.path}
              fill={tone.rim}
              stroke={tone.rim}
              strokeWidth={12}
              strokeLinejoin="round"
            />
            {/* Inner sticker surface */}
            <path
              d={spec.path}
              fill={tone.bg}
              stroke={tone.border}
              strokeWidth={1.75}
              strokeLinejoin="round"
            />
          </svg>

          <div
            className={`absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none ${
              isStarburst ? "px-9" : isPill ? "px-8" : "px-10"
            }`}
            style={{ color: tone.fg }}
          >
            <span
              className="font-mono text-[10px] tracking-wider uppercase mb-1"
              style={{ color: tone.muted }}
            >
              {sticker.index} · {sticker.category}
            </span>
            <h3
              className={`font-display font-semibold leading-[1.12] tracking-tight ${
                isPill ? "text-[17px]" : "text-[19px]"
              }`}
            >
              {sticker.title}
            </h3>
            {!isPill && sticker.subtitle && (
              <p
                className="text-[11px] mt-1 leading-tight line-clamp-2"
                style={{ color: tone.muted }}
              >
                {sticker.subtitle}
              </p>
            )}
          </div>
        </div>
      </div>
    );
  }

  // Custom SVG Path sticker
  const pathData =
    sticker.customPath?.trim() || VECTOR_SHAPES.blob.path;
  const baseWidth = 264;
  const baseHeight = 176;
  const targetWidth = sticker.width ?? baseWidth;
  const scale = targetWidth / baseWidth;

  return (
    <div
      className={`relative inline-block ${
        shapeHitbox ? "svg-shape-hitbox" : ""
      } ${
        !shapeHitbox && isActive
          ? "rounded-[8px] ring-2 ring-[#FF5500] ring-offset-4 ring-offset-[#F5F5F5]"
          : ""
      }`.trim()}
      style={{
        width: Math.round(baseWidth * scale),
        height: Math.round(baseHeight * scale),
        filter: shapeHitbox && isActive ? ACTIVE_CONTOUR_FILTER : undefined,
      }}
    >
      <div
        className="relative"
        style={{
          width: baseWidth,
          height: baseHeight,
          transform: scale !== 1 ? `scale(${scale})` : undefined,
          transformOrigin: "top left",
        }}
      >
        <svg
          viewBox="0 0 300 200"
          width={baseWidth}
          height={baseHeight}
          className="overflow-visible block"
          aria-hidden="true"
        >
          <path
            d={pathData}
            fill={tone.rim}
            stroke={tone.rim}
            strokeWidth={12}
            strokeLinejoin="round"
          />
          <path
            d={pathData}
            fill={tone.bg}
            stroke={tone.border}
            strokeWidth={1.75}
            strokeLinejoin="round"
          />
        </svg>

        <div
          className="absolute inset-0 flex flex-col items-center justify-center text-center px-9 pointer-events-none"
          style={{ color: tone.fg }}
        >
          <span
            className="font-mono text-[10px] tracking-wider uppercase mb-1"
            style={{ color: tone.muted }}
          >
            {sticker.index} · {sticker.category}
          </span>
          <h3 className="font-display text-[18px] font-semibold leading-tight tracking-tight">
            {sticker.title}
          </h3>
        </div>
      </div>
    </div>
  );
}

export interface StickerItemProps {
  sticker: CanvasSticker;
  constraintsRef: React.RefObject<HTMLDivElement | null>;
  zIndex: number;
  canvasZoom?: MotionValue<number>;
  resetSignal?: number;
  isHighlighted?: boolean;
  showTooltip?: boolean;
  actionLabel?: string;
  onBringToFront: (id: string) => void;
  onOpen: (sticker: CanvasSticker) => void;
  onMoved?: () => void;
  onDrop?: (id: string, releaseAngle: number) => void;
  onDragCommit?: (id: string, deltaX: number, deltaY: number) => void;
  onFocusElement?: (element: HTMLDivElement) => void;
}

const DROP_TOOLTIP_DELAY_MS = 420;
const DRAG_THRESHOLD_PX = 3;
const MAX_HOVER_TILT_DEG = 6.5;
const MAX_DRAG_SWAY_DEG = 13;
const MAX_TOOLTIP_TILT_DEG = 12;
const DRAG_SWAY_FACTOR = 0.009;
const TOOLTIP_TILT_FACTOR = 0.0085;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
const subscribeNoop = () => () => {};
const getIsClient = () => true;
const getIsServer = () => false;

function shiftRotationRandomly(
  base: number,
  minDelta: number,
  maxDelta: number,
  minEffectiveShift: number
): number {
  const dir = Math.random() < 0.5 ? 1 : -1;
  const delta = minDelta + Math.random() * (maxDelta - minDelta);
  const clamp = (value: number) => Math.max(-32, Math.min(32, value));

  let next = clamp(base + dir * delta);
  if (Math.abs(next - base) < minEffectiveShift) {
    next = clamp(base - dir * delta);
  }
  return Math.round(next * 10) / 10;
}

function randomHoverRotate(base: number): number {
  return shiftRotationRandomly(base, 2.0, 7.5, 2.0);
}

export default function StickerItem({
  sticker,
  constraintsRef,
  zIndex,
  canvasZoom,
  resetSignal = 0,
  isHighlighted = false,
  showTooltip = false,
  actionLabel = "open project page",
  onBringToFront,
  onOpen,
  onMoved,
  onDrop,
  onDragCommit,
  onFocusElement,
}: StickerItemProps) {
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const tooltipX = useMotionValue(0);
  const tooltipY = useMotionValue(0);
  const shouldReduceMotion = useReducedMotion();
  const isClient = useSyncExternalStore(subscribeNoop, getIsClient, getIsServer);

  const [isHeld, setIsHeld] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [isDropCooldown, setIsDropCooldown] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const [isFocusVisible, setIsFocusVisible] = useState(false);
  const [hoverRotate, setHoverRotate] = useState<number | null>(null);
  const [extractedColor, setExtractedColor] = useState<{
    url: string;
    color: StickerTooltipColor;
  } | null>(null);

  const stickerElRef = useRef<HTMLDivElement>(null);
  const dropTooltipTimerRef = useRef<number | null>(null);
  const lastPointerRef = useRef<{ x: number; y: number; type: string } | null>(null);
  const pointerOriginRef = useRef<{ x: number; y: number } | null>(null);
  const movedDistanceRef = useRef(0);
  const isDraggingRef = useRef(false);
  const stickerRectRef = useRef<DOMRect | null>(null);
  const dragSessionRef = useRef<{
    pointerId: number;
    startClientX: number;
    startClientY: number;
    startX: number;
    startY: number;
    minX: number;
    maxX: number;
    minY: number;
    maxY: number;
    hasStartedDrag: boolean;
  } | null>(null);
  const dragCleanupRef = useRef<(() => void) | null>(null);

  const dragVelocityX = useVelocity(x);
  const dragSwayTarget = useMotionValue(0);
  const dragSway = useSpring(dragSwayTarget, {
    stiffness: 220,
    damping: 20,
    mass: 0.75,
  });

  useMotionValueEvent(dragVelocityX, "change", (vx) => {
    if (shouldReduceMotion || !isDraggingRef.current) {
      dragSwayTarget.set(0);
      return;
    }
    dragSwayTarget.set(
      clamp(vx * DRAG_SWAY_FACTOR, -MAX_DRAG_SWAY_DEG, MAX_DRAG_SWAY_DEG)
    );
  });

  const tooltipVelocityX = useVelocity(tooltipX);
  const tooltipTiltTarget = useMotionValue(0);
  const tooltipTilt = useSpring(tooltipTiltTarget, {
    stiffness: 240,
    damping: 18,
    mass: 0.55,
  });

  useMotionValueEvent(tooltipVelocityX, "change", (vx) => {
    if (shouldReduceMotion) {
      tooltipTiltTarget.set(0);
      return;
    }
    tooltipTiltTarget.set(
      clamp(-vx * TOOLTIP_TILT_FACTOR, -MAX_TOOLTIP_TILT_DEG, MAX_TOOLTIP_TILT_DEG)
    );
  });

  const hoverTiltXTarget = useMotionValue(0);
  const hoverTiltYTarget = useMotionValue(0);
  const hoverTiltX = useSpring(hoverTiltXTarget, {
    stiffness: 300,
    damping: 24,
    mass: 0.5,
  });
  const hoverTiltY = useSpring(hoverTiltYTarget, {
    stiffness: 300,
    damping: 24,
    mass: 0.5,
  });

  const updateTooltipPosition = (clientX: number, clientY: number) => {
    tooltipX.set(clientX);
    tooltipY.set(clientY);
  };

  const snapTooltipPosition = (clientX: number, clientY: number) => {
    tooltipX.jump(clientX);
    tooltipY.jump(clientY);
    tooltipTiltTarget.set(0);
    tooltipTilt.jump(0);
  };

  const resetHoverTilt = useCallback(() => {
    hoverTiltXTarget.set(0);
    hoverTiltYTarget.set(0);
    stickerRectRef.current = null;
  }, [hoverTiltXTarget, hoverTiltYTarget]);

  const updateHoverTilt = (clientX: number, clientY: number) => {
    if (shouldReduceMotion) return;
    let rect = stickerRectRef.current;
    if (!rect) {
      rect = stickerElRef.current?.getBoundingClientRect() ?? null;
      stickerRectRef.current = rect;
    }
    if (!rect || rect.width <= 0 || rect.height <= 0) return;

    const nx = clamp(((clientX - rect.left) / rect.width) * 2 - 1, -1, 1);
    const ny = clamp(((clientY - rect.top) / rect.height) * 2 - 1, -1, 1);
    hoverTiltXTarget.set(ny * MAX_HOVER_TILT_DEG);
    hoverTiltYTarget.set(-nx * MAX_HOVER_TILT_DEG);
  };

  useEffect(() => {
    if (!shouldReduceMotion) return;
    hoverTiltXTarget.set(0);
    hoverTiltYTarget.set(0);
    dragSwayTarget.set(0);
    tooltipTiltTarget.set(0);
  }, [
    shouldReduceMotion,
    hoverTiltXTarget,
    hoverTiltYTarget,
    dragSwayTarget,
    tooltipTiltTarget,
  ]);

  const clearDropTooltipTimer = () => {
    if (dropTooltipTimerRef.current !== null) {
      window.clearTimeout(dropTooltipTimerRef.current);
      dropTooltipTimerRef.current = null;
    }
  };

  const isPointerOverSticker = () => {
    const pt = lastPointerRef.current;
    if (!stickerElRef.current || !pt || pt.type === "touch") {
      return false;
    }
    const hit = document.elementFromPoint(pt.x, pt.y);
    return Boolean(hit && stickerElRef.current.contains(hit));
  };

  useEffect(() => {
    return () => {
      clearDropTooltipTimer();
      dragCleanupRef.current?.();
      dragCleanupRef.current = null;
    };
  }, []);

  // Smoothly return stickers to their resting spots when "Tidy Desk" triggers
  useEffect(() => {
    if (resetSignal === 0) return;
    const ctrlX = animate(x, 0, { type: "spring", stiffness: 320, damping: 28 });
    const ctrlY = animate(y, 0, { type: "spring", stiffness: 320, damping: 28 });
    return () => {
      ctrlX.stop();
      ctrlY.stop();
    };
  }, [resetSignal, x, y]);

  // Ensure held state always clears if pointerup fires outside the element
  useEffect(() => {
    if (!isHeld) return;
    const release = () => setIsHeld(false);
    const cancel = () => {
      isDraggingRef.current = false;
      dragSwayTarget.set(0);
      resetHoverTilt();
      setIsHeld(false);
      setIsDragging(false);
    };
    window.addEventListener("pointerup", release);
    window.addEventListener("pointercancel", cancel);
    return () => {
      window.removeEventListener("pointerup", release);
      window.removeEventListener("pointercancel", cancel);
    };
  }, [isHeld, dragSwayTarget, resetHoverTilt]);

  // Keep pointer coordinates accurate across drag and post-drop cooldown
  useEffect(() => {
    if (!isHeld && !isDragging && !isDropCooldown) return;
    const trackPointer = (e: PointerEvent) => {
      lastPointerRef.current = { x: e.clientX, y: e.clientY, type: e.pointerType };
    };
    window.addEventListener("pointermove", trackPointer, { passive: true });
    window.addEventListener("pointerup", trackPointer, { passive: true });
    return () => {
      window.removeEventListener("pointermove", trackPointer);
      window.removeEventListener("pointerup", trackPointer);
    };
  }, [isHeld, isDragging, isDropCooldown]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;

    e.stopPropagation();
    clearDropTooltipTimer();
    dragCleanupRef.current?.();
    dragCleanupRef.current = null;

    resetHoverTilt();
    setIsDropCooldown(false);
    setIsFocusVisible(false);
    lastPointerRef.current = { x: e.clientX, y: e.clientY, type: e.pointerType };
    pointerOriginRef.current = { x: e.clientX, y: e.clientY };
    movedDistanceRef.current = 0;

    setHoverRotate(null);
    setIsHeld(true);
    onBringToFront(sticker.id);

    const constraintsEl = constraintsRef.current;
    const stickerEl = stickerElRef.current;
    const minX = stickerEl ? -stickerEl.offsetLeft : -Infinity;
    const maxX =
      constraintsEl && stickerEl
        ? Math.max(
            minX,
            constraintsEl.offsetWidth -
              stickerEl.offsetLeft -
              stickerEl.offsetWidth
          )
        : Infinity;
    const minY = stickerEl ? -stickerEl.offsetTop : -Infinity;
    const maxY =
      constraintsEl && stickerEl
        ? Math.max(
            minY,
            constraintsEl.offsetHeight -
              stickerEl.offsetTop -
              stickerEl.offsetHeight
          )
        : Infinity;

    dragSessionRef.current = {
      pointerId: e.pointerId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      startX: x.get(),
      startY: y.get(),
      minX,
      maxX,
      minY,
      maxY,
      hasStartedDrag: false,
    };

    const handleWindowPointerMove = (ev: PointerEvent) => {
      const session = dragSessionRef.current;
      if (!session || ev.pointerId !== session.pointerId) return;

      lastPointerRef.current = {
        x: ev.clientX,
        y: ev.clientY,
        type: ev.pointerType,
      };

      const screenDx = ev.clientX - session.startClientX;
      const screenDy = ev.clientY - session.startClientY;
      const screenDist = Math.hypot(screenDx, screenDy);

      if (!session.hasStartedDrag && screenDist >= DRAG_THRESHOLD_PX) {
        session.hasStartedDrag = true;
        clearDropTooltipTimer();
        isDraggingRef.current = true;
        resetHoverTilt();
        setIsDropCooldown(false);
        setIsDragging(true);
        setIsHeld(true);
        onBringToFront(sticker.id);
      }

      if (session.hasStartedDrag) {
        const rawScale = canvasZoom ? canvasZoom.get() : 1;
        const scale = rawScale > 0 ? rawScale : 1;
        const nextX = clamp(
          session.startX + screenDx / scale,
          session.minX,
          session.maxX
        );
        const nextY = clamp(
          session.startY + screenDy / scale,
          session.minY,
          session.maxY
        );
        x.set(nextX);
        y.set(nextY);
      }
    };

    const finishDragSession = (ev: PointerEvent) => {
      const session = dragSessionRef.current;
      if (!session || ev.pointerId !== session.pointerId) return;

      dragCleanupRef.current?.();
      dragCleanupRef.current = null;
      dragSessionRef.current = null;

      lastPointerRef.current = {
        x: ev.clientX,
        y: ev.clientY,
        type: ev.pointerType,
      };

      if (session.hasStartedDrag) {
        const deltaX = x.get() - session.startX;
        const deltaY = y.get() - session.startY;
        const screenDist = Math.hypot(
          ev.clientX - session.startClientX,
          ev.clientY - session.startClientY
        );
        const worldDist = Math.hypot(deltaX, deltaY);

        const releaseAngle = dragSway.get();
        isDraggingRef.current = false;
        dragSwayTarget.set(0);
        resetHoverTilt();
        movedDistanceRef.current = Math.max(screenDist, worldDist);
        setIsDragging(false);
        setIsHeld(false);
        setHoverRotate(null);

        if (screenDist >= 4 || worldDist >= 4) {
          onMoved?.();
          onDrop?.(sticker.id, releaseAngle);
        }

        if (onDragCommit && worldDist >= 1) {
          onDragCommit(sticker.id, deltaX, deltaY);
          x.jump(0);
          y.jump(0);
        }

        if (showTooltip) {
          clearDropTooltipTimer();
          setIsDropCooldown(true);
          dropTooltipTimerRef.current = window.setTimeout(() => {
            dropTooltipTimerRef.current = null;
            const over = isPointerOverSticker();
            if (over && lastPointerRef.current) {
              snapTooltipPosition(
                lastPointerRef.current.x,
                lastPointerRef.current.y
              );
            }
            setIsDropCooldown(false);
            setIsHovered(over);
          }, DROP_TOOLTIP_DELAY_MS);
        }
      } else {
        setIsHeld(false);
      }
    };

    window.addEventListener("pointermove", handleWindowPointerMove);
    window.addEventListener("pointerup", finishDragSession);
    window.addEventListener("pointercancel", finishDragSession);

    dragCleanupRef.current = () => {
      window.removeEventListener("pointermove", handleWindowPointerMove);
      window.removeEventListener("pointerup", finishDragSession);
      window.removeEventListener("pointercancel", finishDragSession);
    };
  };

  const handleClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (pointerOriginRef.current) {
      const dist = Math.hypot(
        e.clientX - pointerOriginRef.current.x,
        e.clientY - pointerOriginRef.current.y
      );
      if (dist >= 6 || movedDistanceRef.current >= 6) {
        return;
      }
    }
    onOpen(sticker);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      onBringToFront(sticker.id);
      onOpen(sticker);
      return;
    }

    const step = 18;
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      onBringToFront(sticker.id);
      if (onDragCommit) {
        onDragCommit(sticker.id, -step, 0);
      } else {
        x.set(x.get() - step);
      }
      onMoved?.();
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      onBringToFront(sticker.id);
      if (onDragCommit) {
        onDragCommit(sticker.id, step, 0);
      } else {
        x.set(x.get() + step);
      }
      onMoved?.();
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      onBringToFront(sticker.id);
      if (onDragCommit) {
        onDragCommit(sticker.id, 0, -step);
      } else {
        y.set(y.get() - step);
      }
      onMoved?.();
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      onBringToFront(sticker.id);
      if (onDragCommit) {
        onDragCommit(sticker.id, 0, step);
      } else {
        y.set(y.get() + step);
      }
      onMoved?.();
    }
  };

  const usesShapeHitbox =
    (sticker.shape === "cutout" && isSvgUrl(sticker.imageUrl)) ||
    sticker.shape === "starburst" ||
    sticker.shape === "blob" ||
    sticker.shape === "pill" ||
    sticker.shape === "custom-svg";

  const tooltipTitle = sticker.title.trim();
  const tooltipCategory = sticker.category.trim();
  const hasTooltip = showTooltip && Boolean(tooltipTitle);
  const tooltipId = `sticker-tooltip-${sticker.id}`;
  const isTooltipVisible =
    hasTooltip &&
    (isHovered || isFocusVisible) &&
    !isHeld &&
    !isDragging &&
    !isDropCooldown;

  const colorSourceUrl =
    hasTooltip &&
    (sticker.shape === "cutout" || sticker.shape === "polaroid") &&
    sticker.imageUrl
      ? sticker.imageUrl
      : undefined;
  const cachedTooltipColor = colorSourceUrl
    ? getCachedStickerTooltipColor(colorSourceUrl)
    : undefined;

  useEffect(() => {
    if (!colorSourceUrl || cachedTooltipColor) return;
    let cancelled = false;
    extractStickerTooltipColor(colorSourceUrl, sticker.tone).then((color) => {
      if (!cancelled) {
        setExtractedColor({ url: colorSourceUrl, color });
      }
    });
    return () => {
      cancelled = true;
    };
  }, [colorSourceUrl, cachedTooltipColor, sticker.tone]);

  const tooltipColor = useMemo(() => {
    if (cachedTooltipColor) return cachedTooltipColor;
    if (colorSourceUrl && extractedColor?.url === colorSourceUrl) {
      return extractedColor.color;
    }
    return getToneTooltipColor(sticker.tone);
  }, [cachedTooltipColor, colorSourceUrl, extractedColor, sticker.tone]);

  return (
    <motion.div
      ref={stickerElRef}
      onPointerDown={handlePointerDown}
      onPointerMove={(e) => {
        if (e.pointerType !== "touch") {
          lastPointerRef.current = {
            x: e.clientX,
            y: e.clientY,
            type: e.pointerType,
          };
          if (!isHeld && !isDragging && !isDropCooldown) {
            if (showTooltip) {
              updateTooltipPosition(e.clientX, e.clientY);
            }
            if (isHovered) {
              updateHoverTilt(e.clientX, e.clientY);
            }
          }
        }
      }}
      onPointerUp={() => setIsHeld(false)}
      onPointerCancel={() => {
        isDraggingRef.current = false;
        dragSwayTarget.set(0);
        resetHoverTilt();
        setIsHeld(false);
        setIsDragging(false);
      }}
      onHoverStart={(event) => {
        stickerRectRef.current = stickerElRef.current?.getBoundingClientRect() ?? null;
        if (showTooltip && event.pointerType !== "touch") {
          lastPointerRef.current = {
            x: event.clientX,
            y: event.clientY,
            type: event.pointerType,
          };
          if (!isHeld && !isDragging) {
            snapTooltipPosition(event.clientX, event.clientY);
          }
        }
        if (event.pointerType !== "touch" && !isHeld && !isDragging && !isDropCooldown) {
          updateHoverTilt(event.clientX, event.clientY);
        }
        setHoverRotate(randomHoverRotate(sticker.rotation));
        setIsHovered(true);
      }}
      onHoverEnd={() => {
        resetHoverTilt();
        setIsHovered(false);
        setHoverRotate(null);
      }}
      onClick={handleClick}
      onKeyDown={handleKeyDown}
      onFocus={(e) => {
        onBringToFront(sticker.id);
        if (e.currentTarget.matches(":focus-visible")) {
          if (showTooltip) {
            const rect = e.currentTarget.getBoundingClientRect();
            snapTooltipPosition(rect.left + rect.width / 2, rect.top);
          }
          setIsFocusVisible(true);
          onFocusElement?.(e.currentTarget);
        }
      }}
      onBlur={() => {
        resetHoverTilt();
        setIsFocusVisible(false);
      }}
      tabIndex={0}
      role="button"
      data-sticker-item="true"
      aria-label={`${sticker.title}, ${sticker.category} (${sticker.year}). Drag to move or press Enter to ${actionLabel}.`}
      aria-describedby={hasTooltip && isClient ? tooltipId : undefined}
      className={`absolute select-none touch-none rounded-[8px] focus-visible:outline-2 focus-visible:outline-[#FF5500] ${
        isHeld ? "cursor-grabbing" : "cursor-grab active:cursor-grabbing"
      } ${usesShapeHitbox ? "pointer-events-none" : ""}`.trim()}
      style={{
        x,
        y,
        left: `${sticker.leftPercent}%`,
        top: `${sticker.topPercent}%`,
        zIndex,
      }}
    >
      {hasTooltip &&
        isClient &&
        createPortal(
          <motion.div
            className="pointer-events-none fixed top-0 left-0 z-50 w-0 h-0"
            style={{ x: tooltipX, y: tooltipY }}
          >
            <span
              id={tooltipId}
              role="tooltip"
              aria-hidden={!isTooltipVisible}
              className={`pointer-events-none absolute bottom-8 left-0 -translate-x-1/2 whitespace-nowrap select-none font-round font-bold transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                isTooltipVisible
                  ? "opacity-100 translate-y-0 scale-100"
                  : "opacity-0 translate-y-1.5 scale-95"
              }`}
            >
              <motion.span
                className={`relative inline-block origin-bottom katagami-tooltip-shadow ${
                  isTooltipVisible ? "will-change-transform" : ""
                }`.trim()}
                style={{ rotate: tooltipTilt }}
              >
                <span
                  aria-hidden="true"
                  className="flex flex-col items-center gap-1"
                >
                  <span className="katagami-tooltip-stroke text-[20px] sm:text-[22px] tracking-[-0.01em] leading-[1.08]">
                    {tooltipTitle}
                  </span>
                  {tooltipCategory && (
                    <span className="katagami-tooltip-stroke text-[13px] sm:text-[14px] tracking-[0.01em] leading-none">
                      {tooltipCategory}
                    </span>
                  )}
                </span>
                <span className="absolute inset-0 flex flex-col items-center gap-1">
                  <span
                    className="text-[20px] sm:text-[22px] tracking-[-0.01em] leading-[1.08]"
                    style={{
                      color: tooltipColor.solid,
                      backgroundImage: tooltipColor.gradient,
                      WebkitBackgroundClip: "text",
                      backgroundClip: "text",
                      WebkitTextFillColor: "transparent",
                    }}
                  >
                    {tooltipTitle}
                  </span>
                  {tooltipCategory && (
                    <span className="text-[13px] sm:text-[14px] tracking-[0.01em] leading-none text-[#111111]">
                      {tooltipCategory}
                    </span>
                  )}
                </span>
              </motion.span>
            </span>
          </motion.div>,
          document.body
        )}
      <motion.div
        className={usesShapeHitbox ? "pointer-events-none" : undefined}
        animate={{
          scale: isHeld ? 1.09 : isHovered ? 1.025 : 1,
          y: isHeld ? -4 : 0,
          rotate: isHeld
            ? 0
            : isHovered && hoverRotate !== null
              ? hoverRotate
              : sticker.rotation,
          filter: isHeld
            ? "drop-shadow(0 24px 32px rgba(17, 17, 17, 0.24)) drop-shadow(0 6px 10px rgba(17, 17, 17, 0.12))"
            : isHighlighted
              ? "drop-shadow(0 14px 24px rgba(184, 59, 34, 0.28))"
              : "drop-shadow(0 2px 0 rgba(17, 17, 17, 0.12)) drop-shadow(0 7px 14px rgba(17, 17, 17, 0.08))",
        }}
        transition={
          isHeld
            ? {
                type: "spring",
                stiffness: 480,
                damping: 30,
                mass: 0.7,
                rotate: {
                  type: "spring",
                  stiffness: 260,
                  damping: 24,
                  mass: 0.75,
                },
              }
            : {
                type: "spring",
                stiffness: 340,
                damping: 26,
                mass: 0.75,
                rotate: {
                  type: "spring",
                  stiffness: 210,
                  damping: 20,
                  mass: 0.85,
                },
              }
        }
      >
        <motion.div
          className={`${usesShapeHitbox ? "pointer-events-none" : ""} ${
            isHovered || isHeld || isDragging ? "will-change-transform" : ""
          }`.trim()}
          style={{
            transformPerspective: 900,
            rotate: dragSway,
            rotateX: hoverTiltX,
            rotateY: hoverTiltY,
          }}
        >
          <StickerGraphic
            sticker={sticker}
            isActive={isHighlighted}
            shapeHitbox={usesShapeHitbox}
          />
        </motion.div>
      </motion.div>
    </motion.div>
  );
}
