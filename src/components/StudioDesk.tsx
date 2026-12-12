"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  animate,
  motion,
  useMotionTemplate,
  useMotionValue,
  type AnimationPlaybackControls,
} from "framer-motion";
import { Minus, Plus, Search } from "kubai-icons-react/line";
import {
  DESK_CANVAS_SCALE,
  SITE_PROFILE,
  type CanvasSticker,
} from "@/data/portfolio";
import {
  generateDeskLayout,
  type StickerPlacement,
} from "@/lib/deskLayout";
import DeskHeader from "./DeskHeader";
import StickerItem, { StickerGraphic } from "./StickerItem";

const CANVAS_SIZE_PERCENT = DESK_CANVAS_SCALE * 100;
const CANVAS_OFFSET_PERCENT = -((DESK_CANVAS_SCALE - 1) / 2) * 100;

const MIN_ZOOM = 1 / DESK_CANVAS_SCALE;
const MAX_ZOOM = 2.0;
const DEFAULT_ZOOM = 1.0;
const SLIDER_MIN = 0;
const SLIDER_MAX = 100;
const SLIDER_MID = 50;
const SLIDER_SNAP_RADIUS = 1.2;
const SLIDER_BUTTON_STEP = 10;
const ZOOM_POPUP_HIDE_DELAY_MS = 900;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function sliderToZoom(sliderVal: number): number {
  const clamped = clamp(sliderVal, SLIDER_MIN, SLIDER_MAX);
  if (Math.abs(clamped - SLIDER_MID) <= SLIDER_SNAP_RADIUS) {
    return DEFAULT_ZOOM;
  }
  if (clamped < SLIDER_MID) {
    return MIN_ZOOM * Math.pow(1 / MIN_ZOOM, clamped / SLIDER_MID);
  }
  return Math.pow(MAX_ZOOM, (clamped - SLIDER_MID) / SLIDER_MID);
}

function zoomToSlider(z: number): number {
  const clamped = clamp(z, MIN_ZOOM, MAX_ZOOM);
  if (clamped < 1) {
    return SLIDER_MID * (Math.log(clamped / MIN_ZOOM) / Math.log(1 / MIN_ZOOM));
  }
  return SLIDER_MID + SLIDER_MID * (Math.log(clamped) / Math.log(MAX_ZOOM));
}

function prefersReducedMotion(): boolean {
  if (typeof window === "undefined") return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

const MAX_RESTING_ROTATION = 24;
const MIN_DROP_FLUTTER = 2.5;
const MAX_DROP_FLUTTER = 7.5;
let cachedClientLayout: Record<string, StickerPlacement> | null = null;
let cachedLayoutKey = "";
let activeDeskMounts = 0;
const subscribeNoop = () => () => {};
const getServerLayout = (): Record<string, StickerPlacement> | null => null;

function getClientLayoutFor(
  stickers: CanvasSticker[],
  key: string
): Record<string, StickerPlacement> {
  if (cachedLayoutKey !== key || cachedClientLayout === null) {
    const viewportWidth =
      typeof window !== "undefined" ? window.innerWidth : undefined;
    const viewportHeight =
      typeof window !== "undefined" ? window.innerHeight : undefined;
    cachedClientLayout = generateDeskLayout(stickers, {
      viewportWidth,
      viewportHeight,
    });
    cachedLayoutKey = key;
  }
  return cachedClientLayout;
}

function computeDropRotation(
  currentResting: number,
  releaseAngle?: number
): number {
  const origin = releaseAngle ?? currentResting;

  if (Math.abs(origin) > MAX_RESTING_ROTATION) {
    const inward = 2 + Math.random() * 4;
    const settled = clamp(
      origin - Math.sign(origin) * inward,
      -MAX_RESTING_ROTATION,
      MAX_RESTING_ROTATION
    );
    return Math.round(settled * 10) / 10;
  }

  const delta =
    MIN_DROP_FLUTTER + Math.random() * (MAX_DROP_FLUTTER - MIN_DROP_FLUTTER);
  const dir = Math.random() < 0.5 ? 1 : -1;
  const primary = clamp(
    origin + dir * delta,
    -MAX_RESTING_ROTATION,
    MAX_RESTING_ROTATION
  );
  const flipped = clamp(
    origin - dir * delta,
    -MAX_RESTING_ROTATION,
    MAX_RESTING_ROTATION
  );

  let chosen: number;
  if (
    Math.abs(primary - origin) >= MIN_DROP_FLUTTER &&
    (Math.abs(primary - currentResting) >= 1.5 ||
      Math.abs(flipped - origin) < MIN_DROP_FLUTTER)
  ) {
    chosen = primary;
  } else if (Math.abs(flipped - origin) >= MIN_DROP_FLUTTER) {
    chosen = flipped;
  } else {
    chosen =
      Math.abs(primary - origin) >= Math.abs(flipped - origin)
        ? primary
        : flipped;
  }

  return Math.round(chosen * 10) / 10;
}

interface StudioDeskProps {
  stickers: CanvasSticker[];
  stickerHrefs: Record<string, string>;
}

export default function StudioDesk({
  stickers,
  stickerHrefs,
}: StudioDeskProps) {
  const router = useRouter();
  const viewportRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLDivElement>(null);
  const topZRef = useRef(20 + stickers.length);
  const panX = useMotionValue(0);
  const panY = useMotionValue(0);
  const zoom = useMotionValue(DEFAULT_ZOOM);
  const canvasTransform = useMotionTemplate`scale(${zoom}) translate3d(${panX}px, ${panY}px, 0px)`;
  const zoomAnimRef = useRef<AnimationPlaybackControls | null>(null);
  const targetZoomRef = useRef(DEFAULT_ZOOM);
  const [targetZoom, setTargetZoom] = useState(DEFAULT_ZOOM);
  const [isSliding, setIsSliding] = useState(false);
  const [isZoomPopupVisible, setIsZoomPopupVisible] = useState(false);
  const zoomPopupTimerRef = useRef<number | null>(null);
  const sliderDragCleanupRef = useRef<(() => void) | null>(null);
  const panAnimRef = useRef<{
    x?: AnimationPlaybackControls;
    y?: AnimationPlaybackControls;
  }>({});
  const panDragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    originX: number;
    originY: number;
    samples: Array<{ x: number; y: number; t: number }>;
  } | null>(null);
  const stickerLayoutKey = stickers.map((s) => s.id).join("|");
  const initialLayout = useSyncExternalStore(
    subscribeNoop,
    () => getClientLayoutFor(stickers, stickerLayoutKey),
    getServerLayout
  );
  const [dropRotations, setDropRotations] = useState<Record<string, number>>(
    {}
  );

  const [zOrder, setZOrder] = useState<Record<string, number>>({});

  const [isPanning, setIsPanning] = useState(false);
  const [hasPanned, setHasPanned] = useState(false);

  const getPanBounds = useCallback(
    (scale = zoom.get()) => {
      const rect = viewportRef.current?.getBoundingClientRect();
      if (!rect) return { maxX: 0, maxY: 0 };
      const halfExtraFactor = Math.max(0, (DESK_CANVAS_SCALE - 1 / scale) / 2);
      return {
        maxX: halfExtraFactor * rect.width,
        maxY: halfExtraFactor * rect.height,
      };
    },
    [zoom]
  );

  const stopPanAnimations = useCallback(() => {
    panAnimRef.current.x?.stop();
    panAnimRef.current.y?.stop();
    panAnimRef.current = {};
  }, []);

  const stopZoomAnimation = useCallback(() => {
    zoomAnimRef.current?.stop();
    zoomAnimRef.current = null;
  }, []);

  const clearZoomPopupTimer = useCallback(() => {
    if (zoomPopupTimerRef.current !== null) {
      window.clearTimeout(zoomPopupTimerRef.current);
      zoomPopupTimerRef.current = null;
    }
  }, []);

  const revealZoomPopup = useCallback(() => {
    setIsZoomPopupVisible(true);
    clearZoomPopupTimer();
    zoomPopupTimerRef.current = window.setTimeout(() => {
      zoomPopupTimerRef.current = null;
      setIsZoomPopupVisible(false);
    }, ZOOM_POPUP_HIDE_DELAY_MS);
  }, [clearZoomPopupTimer]);

  const recenterCanvas = useCallback(() => {
    stopPanAnimations();
    if (prefersReducedMotion()) {
      panX.set(0);
      panY.set(0);
      return;
    }
    panAnimRef.current = {
      x: animate(panX, 0, { type: "spring", stiffness: 280, damping: 30 }),
      y: animate(panY, 0, { type: "spring", stiffness: 280, damping: 30 }),
    };
  }, [panX, panY, stopPanAnimations]);

  const applyZoom = useCallback(
    (
      nextZoom: number,
      options?: {
        immediate?: boolean;
        anchorClient?: { x: number; y: number };
        silent?: boolean;
      }
    ) => {
      const clamped = clamp(nextZoom, MIN_ZOOM, MAX_ZOOM);
      stopZoomAnimation();
      targetZoomRef.current = clamped;
      setTargetZoom(clamped);
      if (!options?.silent) {
        revealZoomPopup();
      }

      if (options?.anchorClient) {
        stopPanAnimations();
        const vRect = viewportRef.current?.getBoundingClientRect();
        const prevZoom = zoom.get() || DEFAULT_ZOOM;
        if (vRect) {
          const mx = options.anchorClient.x - (vRect.left + vRect.width / 2);
          const my = options.anchorClient.y - (vRect.top + vRect.height / 2);
          const nextPanX = panX.get() + mx * (1 / clamped - 1 / prevZoom);
          const nextPanY = panY.get() + my * (1 / clamped - 1 / prevZoom);
          const { maxX, maxY } = getPanBounds(clamped);
          panX.set(clamp(nextPanX, -maxX, maxX));
          panY.set(clamp(nextPanY, -maxY, maxY));
        }
        zoom.set(clamped);
        return;
      }

      if (options?.immediate || prefersReducedMotion()) {
        zoom.set(clamped);
        return;
      }

      zoomAnimRef.current = animate(zoom, clamped, {
        type: "spring",
        stiffness: 460,
        damping: 40,
        mass: 0.35,
      });
    },
    [
      getPanBounds,
      panX,
      panY,
      revealZoomPopup,
      stopPanAnimations,
      stopZoomAnimation,
      zoom,
    ]
  );

  const stepZoom = useCallback(
    (deltaSlider: number) => {
      const currentSlider = zoomToSlider(targetZoomRef.current);
      let nextSlider = clamp(
        currentSlider + deltaSlider,
        SLIDER_MIN,
        SLIDER_MAX
      );
      if (
        (currentSlider < SLIDER_MID && nextSlider > SLIDER_MID) ||
        (currentSlider > SLIDER_MID && nextSlider < SLIDER_MID) ||
        Math.abs(nextSlider - SLIDER_MID) <= SLIDER_SNAP_RADIUS
      ) {
        nextSlider = SLIDER_MID;
      }
      applyZoom(sliderToZoom(nextSlider));
    },
    [applyZoom]
  );

  const resetDeskView = useCallback(() => {
    recenterCanvas();
    applyZoom(DEFAULT_ZOOM, {
      silent: Math.abs(targetZoomRef.current - DEFAULT_ZOOM) < 0.001,
    });
  }, [applyZoom, recenterCanvas]);

  const handleSliderPointerDown = (
    e: React.PointerEvent<HTMLInputElement>
  ) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;

    sliderDragCleanupRef.current?.();
    clearZoomPopupTimer();
    setIsSliding(true);
    setIsZoomPopupVisible(true);

    const finishSliderDrag = () => {
      sliderDragCleanupRef.current?.();
      sliderDragCleanupRef.current = null;
      setIsSliding(false);
      revealZoomPopup();
    };

    window.addEventListener("pointerup", finishSliderDrag);
    window.addEventListener("pointercancel", finishSliderDrag);
    sliderDragCleanupRef.current = () => {
      window.removeEventListener("pointerup", finishSliderDrag);
      window.removeEventListener("pointercancel", finishSliderDrag);
    };
  };

  useEffect(() => {
    return () => {
      stopPanAnimations();
      stopZoomAnimation();
      clearZoomPopupTimer();
      sliderDragCleanupRef.current?.();
      sliderDragCleanupRef.current = null;
    };
  }, [clearZoomPopupTimer, stopPanAnimations, stopZoomAnimation]);

  useEffect(() => {
    return zoom.on("change", (latestZoom) => {
      const { maxX, maxY } = getPanBounds(latestZoom);
      const clampedX = clamp(panX.get(), -maxX, maxX);
      const clampedY = clamp(panY.get(), -maxY, maxY);
      if (clampedX !== panX.get()) panX.set(clampedX);
      if (clampedY !== panY.get()) panY.set(clampedY);
    });
  }, [getPanBounds, panX, panY, zoom]);

  useEffect(() => {
    const updatePanned = () => {
      const panned = Math.hypot(panX.get(), panY.get()) > 4;
      setHasPanned((prev) => (prev === panned ? prev : panned));
    };
    const unsubX = panX.on("change", updatePanned);
    const unsubY = panY.on("change", updatePanned);
    return () => {
      unsubX();
      unsubY();
    };
  }, [panX, panY]);

  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport) return;

    const clampPanToBounds = () => {
      const { maxX, maxY } = getPanBounds();
      const clampedX = clamp(panX.get(), -maxX, maxX);
      const clampedY = clamp(panY.get(), -maxY, maxY);
      if (clampedX !== panX.get()) panX.set(clampedX);
      if (clampedY !== panY.get()) panY.set(clampedY);
    };

    const observer = new ResizeObserver(clampPanToBounds);
    observer.observe(viewport);
    return () => observer.disconnect();
  }, [getPanBounds, panX, panY]);

  useEffect(() => {
    const viewport = viewportRef.current;
    if (!viewport) return;

    const handleWheel = (e: WheelEvent) => {
      if (e.ctrlKey || e.metaKey) {
        e.preventDefault();
        const rawDelta = e.deltaMode === 1 ? e.deltaY * 16 : e.deltaY;
        const clampedDeltaY = clamp(rawDelta, -120, 120);
        const nextZoom = zoom.get() * Math.exp(-clampedDeltaY * 0.0025);
        applyZoom(nextZoom, {
          immediate: true,
          anchorClient: { x: e.clientX, y: e.clientY },
        });
        return;
      }
      e.preventDefault();
      stopPanAnimations();
      const z = zoom.get() || DEFAULT_ZOOM;
      const { maxX, maxY } = getPanBounds(z);
      panX.set(clamp(panX.get() - e.deltaX / z, -maxX, maxX));
      panY.set(clamp(panY.get() - e.deltaY / z, -maxY, maxY));
    };

    viewport.addEventListener("wheel", handleWheel, { passive: false });
    return () => viewport.removeEventListener("wheel", handleWheel);
  }, [applyZoom, getPanBounds, panX, panY, stopPanAnimations, zoom]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.isContentEditable ||
          Boolean(target.closest("input, textarea, select")))
      ) {
        return;
      }

      if (e.key === "+" || e.key === "=") {
        e.preventDefault();
        stepZoom(SLIDER_BUTTON_STEP);
      } else if (e.key === "-" || e.key === "_") {
        e.preventDefault();
        stepZoom(-SLIDER_BUTTON_STEP);
      } else if (e.key === "0") {
        e.preventDefault();
        applyZoom(DEFAULT_ZOOM);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [applyZoom, stepZoom]);

  useEffect(() => {
    router.prefetch("/arsip");
    router.prefetch("/profil");
  }, [router]);

  useEffect(() => {
    activeDeskMounts += 1;
    return () => {
      activeDeskMounts -= 1;
      queueMicrotask(() => {
        if (activeDeskMounts === 0) {
          cachedClientLayout = null;
          cachedLayoutKey = "";
        }
      });
    };
  }, []);

  const bringToFront = (id: string) => {
    topZRef.current += 1;
    const nextZ = topZRef.current;
    setZOrder((prev) => ({ ...prev, [id]: nextZ }));
  };

  const handleOpenSticker = (sticker: CanvasSticker) => {
    const href = stickerHrefs[sticker.id];
    if (href) {
      router.push(href);
    }
  };

  const handleDropSticker = (id: string, releaseAngle: number) => {
    setDropRotations((prev) => {
      const current = prev[id] ?? initialLayout?.[id]?.rotation ?? 0;
      return {
        ...prev,
        [id]: computeDropRotation(current, releaseAngle),
      };
    });
  };

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    const target = e.target as HTMLElement | null;
    if (
      target?.closest(
        "[data-sticker-item], button, a, input, select, textarea"
      )
    ) {
      return;
    }

    const { maxX, maxY } = getPanBounds();
    if (maxX === 0 && maxY === 0) return;

    stopPanAnimations();
    e.currentTarget.setPointerCapture(e.pointerId);
    panDragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      originX: panX.get(),
      originY: panY.get(),
      samples: [{ x: e.clientX, y: e.clientY, t: performance.now() }],
    };
    setIsPanning(true);
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = panDragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;

    const z = zoom.get() || DEFAULT_ZOOM;
    const { maxX, maxY } = getPanBounds(z);
    const nextX = clamp(
      drag.originX + (e.clientX - drag.startX) / z,
      -maxX,
      maxX
    );
    const nextY = clamp(
      drag.originY + (e.clientY - drag.startY) / z,
      -maxY,
      maxY
    );
    panX.set(nextX);
    panY.set(nextY);

    const now = performance.now();
    drag.samples.push({ x: e.clientX, y: e.clientY, t: now });
    const cutoff = now - 100;
    while (drag.samples.length > 2 && drag.samples[0].t < cutoff) {
      drag.samples.shift();
    }
  };

  const finishCanvasPan = (
    e: React.PointerEvent<HTMLDivElement>,
    allowInertia: boolean
  ) => {
    const drag = panDragRef.current;
    if (!drag || drag.pointerId !== e.pointerId) return;

    panDragRef.current = null;
    setIsPanning(false);
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }

    if (!allowInertia || prefersReducedMotion() || drag.samples.length < 2) {
      return;
    }

    const first = drag.samples[0];
    const last = drag.samples[drag.samples.length - 1];
    const dt = (last.t - first.t) / 1000;
    if (dt <= 0.005 || performance.now() - last.t > 90) return;

    const z = zoom.get() || DEFAULT_ZOOM;
    const { maxX, maxY } = getPanBounds(z);
    if (maxX === 0 && maxY === 0) return;

    const screenVx = clamp((last.x - first.x) / dt, -2400, 2400);
    const screenVy = clamp((last.y - first.y) / dt, -2400, 2400);
    if (Math.hypot(screenVx, screenVy) <= 40) return;

    const vx = screenVx / z;
    const vy = screenVy / z;
    panAnimRef.current = {
      x: animate(panX, panX.get(), {
        type: "inertia",
        velocity: vx,
        min: -maxX,
        max: maxX,
        power: 0.25,
        timeConstant: 180,
        bounceStiffness: 360,
        bounceDamping: 40,
      }),
      y: animate(panY, panY.get(), {
        type: "inertia",
        velocity: vy,
        min: -maxY,
        max: maxY,
        power: 0.25,
        timeConstant: 180,
        bounceStiffness: 360,
        bounceDamping: 40,
      }),
    };
  };

  const handleFocusStickerElement = useCallback(
    (element: HTMLDivElement) => {
      const viewport = viewportRef.current;
      if (!viewport) return;

      const vRect = viewport.getBoundingClientRect();
      const eRect = element.getBoundingClientRect();
      const margin = { top: 60, bottom: 72, left: 40, right: 40 };

      let dx = 0;
      let dy = 0;
      if (eRect.left < vRect.left + margin.left) {
        dx = vRect.left + margin.left - eRect.left;
      } else if (eRect.right > vRect.right - margin.right) {
        dx = vRect.right - margin.right - eRect.right;
      }

      if (eRect.top < vRect.top + margin.top) {
        dy = vRect.top + margin.top - eRect.top;
      } else if (eRect.bottom > vRect.bottom - margin.bottom) {
        dy = vRect.bottom - margin.bottom - eRect.bottom;
      }

      if (dx === 0 && dy === 0) return;

      const z = zoom.get() || DEFAULT_ZOOM;
      const { maxX, maxY } = getPanBounds(z);
      const targetX = clamp(panX.get() + dx / z, -maxX, maxX);
      const targetY = clamp(panY.get() + dy / z, -maxY, maxY);

      stopPanAnimations();
      if (prefersReducedMotion()) {
        panX.set(targetX);
        panY.set(targetY);
        return;
      }

      panAnimRef.current = {
        x: animate(panX, targetX, { type: "spring", stiffness: 320, damping: 30 }),
        y: animate(panY, targetY, { type: "spring", stiffness: 320, damping: 30 }),
      };
    },
    [getPanBounds, panX, panY, stopPanAnimations, zoom]
  );

  const canPan = targetZoom > MIN_ZOOM + 0.005;
  const sliderValue = zoomToSlider(targetZoom);
  const zoomPercent = Math.round(targetZoom * 100);
  const isDefaultZoom = zoomPercent === 100;
  const isAtMinZoom = targetZoom <= MIN_ZOOM + 0.001;
  const isAtMaxZoom = targetZoom >= MAX_ZOOM - 0.001;
  const showZoomPopup = isSliding || isZoomPopupVisible;

  return (
    <>
      <DeskHeader onResetFocus={resetDeskView} />

      <main>
        {/* Desktop & Tablet: Interactive Pannable World Canvas & Tactile Sticker Desk */}
        <div
          ref={viewportRef}
          onPointerDown={handleCanvasPointerDown}
          onPointerMove={handleCanvasPointerMove}
          onPointerUp={(e) => finishCanvasPan(e, true)}
          onPointerCancel={(e) => finishCanvasPan(e, false)}
          className={`hidden md:block relative w-full h-[100dvh] overflow-hidden bg-[#EBE4D6] select-none touch-none ${
            canPan
              ? isPanning
                ? "cursor-grabbing"
                : "cursor-grab"
              : "cursor-default"
          }`}
        >
          {/* Large Pannable World Canvas (centered at 0,0 offset) */}
          <motion.div
            ref={canvasRef}
            className="absolute desk-surface will-change-transform shadow-[0_0_0_1px_rgba(27,25,23,0.14),0_28px_72px_rgba(27,25,23,0.12)]"
            style={{
              transform: canvasTransform,
              transformOrigin: "50% 50%",
              left: `${CANVAS_OFFSET_PERCENT}%`,
              top: `${CANVAS_OFFSET_PERCENT}%`,
              width: `${CANVAS_SIZE_PERCENT}%`,
              height: `${CANVAS_SIZE_PERCENT}%`,
            }}
          >
            {/* Centered Printed Editorial Statement anchored in world space */}
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none px-12 z-[1]">
              <div className="max-w-xl text-center">
                <p className="font-mono text-xs uppercase tracking-[0.16em] text-[#57534E] mb-3">
                  {SITE_PROFILE.deskLabel} · Portfolio Template
                </p>
                <h1 className="font-display text-4xl lg:text-5xl font-normal tracking-tight text-[#1B1917] leading-[1.12]">
                  {SITE_PROFILE.headline}
                </h1>
                <p className="text-sm lg:text-[15px] text-[#57534E] mt-4 max-w-md mx-auto leading-relaxed">
                  {SITE_PROFILE.subline}
                </p>
              </div>
            </div>

            {/* Draggable Die-Cut Sticker Layer anchored in world space */}
            {initialLayout &&
              stickers.map((sticker, index) => {
                const placement = initialLayout[sticker.id];
                return (
                  <StickerItem
                    key={sticker.id}
                    sticker={{
                      ...sticker,
                      leftPercent:
                        placement?.leftPercent ?? sticker.leftPercent,
                      topPercent: placement?.topPercent ?? sticker.topPercent,
                      rotation:
                        dropRotations[sticker.id] ??
                        placement?.rotation ??
                        sticker.rotation,
                    }}
                    constraintsRef={canvasRef}
                    zIndex={zOrder[sticker.id] ?? 10 + index}
                    canvasZoom={zoom}
                    showTooltip
                    actionLabel={
                      stickerHrefs[sticker.id]
                        ? "open archive entry"
                        : "move sticker"
                    }
                    onBringToFront={bringToFront}
                    onOpen={handleOpenSticker}
                    onDrop={handleDropSticker}
                    onFocusElement={handleFocusStickerElement}
                  />
                );
              })}
          </motion.div>
        </div>

        {/* Bottom Camera Zoom Slider (containerless, decoupled from pannable viewport) */}
        <div className="hidden md:flex fixed bottom-5 left-1/2 -translate-x-1/2 z-30 pointer-events-none items-center">
          <div
            role="group"
            aria-label="Desk camera zoom controls"
            className="pointer-events-auto relative flex items-center gap-2"
          >
            <button
              type="button"
              onClick={() => stepZoom(-SLIDER_BUTTON_STEP)}
              disabled={isAtMinZoom}
              aria-label="Zoom out"
              title="Zoom out (-)"
              className="w-9 h-9 inline-flex items-center justify-center rounded-none text-[#1B1917] hover:text-[#B83B22] disabled:opacity-30 disabled:hover:text-[#1B1917] disabled:cursor-not-allowed transition-colors cursor-pointer drop-shadow-[0_0_2px_rgba(244,240,232,0.95)]"
            >
              <Minus size={16} strokeWidth={2} trigger="parent" />
            </button>

            <div className="relative w-40 sm:w-48 h-9 flex items-center">
              <div
                role="status"
                aria-hidden={!showZoomPopup}
                style={{
                  left: `calc(${sliderValue}% + ${(50 - sliderValue) * 0.1}px)`,
                }}
                className={`pointer-events-none absolute bottom-full -translate-x-1/2 mb-2 z-20 inline-flex items-center gap-1.5 px-2 py-1 rounded-none bg-[#1B1917] text-[#FFFDF9] border border-[#1B1917] shadow-[0_2px_0_rgba(27,25,23,0.16),0_6px_14px_rgba(27,25,23,0.14)] whitespace-nowrap select-none transition-all duration-150 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                  showZoomPopup
                    ? "opacity-100 translate-y-0 scale-100"
                    : "opacity-0 translate-y-1.5 scale-95"
                }`}
              >
                <Search size={13} strokeWidth={2} color="#FFFDF9" trigger="none" />
                <span className="font-mono text-[11px] font-medium tabular-nums leading-none">
                  {zoomPercent}%
                </span>
              </div>

              <span
                aria-hidden="true"
                className={`pointer-events-none absolute left-1/2 -translate-x-1/2 w-[1px] h-3 transition-colors ${
                  isDefaultZoom ? "bg-[#B83B22]" : "bg-[#1B1917]/35"
                }`}
              />

              <input
                type="range"
                min={SLIDER_MIN}
                max={SLIDER_MAX}
                step={0.5}
                value={sliderValue}
                onPointerDown={handleSliderPointerDown}
                onChange={(e) => applyZoom(sliderToZoom(Number(e.target.value)))}
                onDoubleClick={() => applyZoom(DEFAULT_ZOOM)}
                aria-label="Desk camera zoom"
                aria-valuetext={`${zoomPercent}%`}
                className="desk-zoom-slider relative z-10 w-full cursor-pointer"
              />
            </div>

            <button
              type="button"
              onClick={() => stepZoom(SLIDER_BUTTON_STEP)}
              disabled={isAtMaxZoom}
              aria-label="Zoom in"
              title="Zoom in (+)"
              className="w-9 h-9 inline-flex items-center justify-center rounded-none text-[#1B1917] hover:text-[#B83B22] disabled:opacity-30 disabled:hover:text-[#1B1917] disabled:cursor-not-allowed transition-colors cursor-pointer drop-shadow-[0_0_2px_rgba(244,240,232,0.95)]"
            >
              <Plus size={16} strokeWidth={2} trigger="parent" />
            </button>
          </div>
        </div>

        {/* Bottom Recenter Action (decoupled from pannable viewport) */}
        {hasPanned && (
          <div className="hidden md:flex fixed bottom-4 right-6 z-30 pointer-events-none items-center justify-end">
            <button
              type="button"
              onClick={recenterCanvas}
              className="pointer-events-auto min-h-[44px] px-4 rounded-none text-xs sm:text-sm font-medium border bg-[#FFFDF9] border-[#1B1917] text-[#1B1917] hover:bg-[#1B1917] hover:text-[#FFFDF9] transition-colors cursor-pointer"
            >
              Recenter
            </button>
          </div>
        )}

        {/* Mobile: Reflowed Tactile Sticker Showcase (no overlap or horizontal overflow) */}
        <div className="block md:hidden min-h-[100dvh] w-full desk-surface pt-22 pb-12 px-5">
          <div className="max-w-lg mx-auto space-y-8">
            <header className="space-y-3 pt-2">
              <p className="font-mono text-xs uppercase tracking-[0.14em] text-[#57534E]">
                {SITE_PROFILE.deskLabel} · Template
              </p>
              <h1 className="font-display text-[2rem] font-normal tracking-tight text-[#1B1917] leading-[1.12]">
                {SITE_PROFILE.headline}
              </h1>
              <p className="text-sm text-[#57534E] leading-relaxed">
                Tap any sticker below to open its project page. Switch to a
                larger screen to drag pieces freely across the desk.
              </p>
            </header>

            <section
              aria-label="Project stickers"
              className="grid grid-cols-1 sm:grid-cols-2 gap-6 justify-items-center"
            >
              {stickers.map((sticker) => {
                const rotation =
                  dropRotations[sticker.id] ??
                  initialLayout?.[sticker.id]?.rotation ??
                  sticker.rotation;
                const href = stickerHrefs[sticker.id];
                const graphic = (
                  <motion.div
                    animate={{ rotate: rotation * 0.5 }}
                    whileTap={{ scale: 1.04 }}
                    transition={{ type: "spring", stiffness: 480, damping: 30 }}
                    style={{
                      filter:
                        "drop-shadow(0 2px 0 rgba(27,25,23,0.12)) drop-shadow(0 8px 16px rgba(27,25,23,0.08))",
                    }}
                  >
                    <StickerGraphic sticker={sticker} />
                  </motion.div>
                );

                return href ? (
                  <Link
                    key={sticker.id}
                    href={href}
                    className="block text-left rounded-2xl p-1 focus-visible:outline-2 focus-visible:outline-[#B83B22]"
                  >
                    {graphic}
                  </Link>
                ) : (
                  <div key={sticker.id} className="block text-left p-1">
                    {graphic}
                  </div>
                );
              })}
            </section>

            <footer className="pt-4 border-t border-[#1B1917]/15 text-xs text-[#57534E] flex items-center justify-between gap-2">
              <span>{SITE_PROFILE.brandName}</span>
              <span>Edit data in src/data/portfolio.ts</span>
            </footer>
          </div>
        </div>
      </main>
    </>
  );
}
