import { DESK_CANVAS_SCALE, type CanvasSticker } from "@/data/portfolio";
import { DEFAULT_WHITE_OUTLINE_WIDTH } from "@/lib/inlineSvg";
import { VECTOR_SHAPES } from "@/lib/stickerShapes";

export interface StickerPlacement {
  leftPercent: number;
  topPercent: number;
  rotation: number;
}

export interface DeskLayoutOptions {
  viewportWidth?: number;
  viewportHeight?: number;
  rng?: () => number;
}

export const MAX_OPENING_ROTATION = 18;
const MIN_OPENING_ROTATION = 2.5;
const CANDIDATES_PER_PASS = 100;
const MIN_STICKER_GAP_PX = 28;
const POCKET_HALF_ANGLE_RAD = (22 * Math.PI) / 180;

interface PlacedBox {
  cx: number;
  cy: number;
  halfW: number;
  halfH: number;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function angularDistance(a: number, b: number): number {
  const diff = Math.abs(a - b) % (Math.PI * 2);
  return diff > Math.PI ? Math.PI * 2 - diff : diff;
}

/**
 * Generates an organic tilted resting rotation in [-18, -2.5] U [2.5, 18].
 */
export function randomOpeningRotation(rng: () => number = Math.random): number {
  const dir = rng() < 0.5 ? -1 : 1;
  const magnitude =
    MIN_OPENING_ROTATION +
    rng() * (MAX_OPENING_ROTATION - MIN_OPENING_ROTATION);
  return round1(dir * magnitude);
}

/**
 * Estimates the unrotated visual width and height (px) of a sticker on the desk.
 */
export function estimateStickerSize(sticker: CanvasSticker): {
  width: number;
  height: number;
} {
  if (sticker.shape === "cutout") {
    const baseWidth = sticker.width ?? 220;
    const pad = sticker.whiteOutline
      ? Math.ceil(
          (sticker.whiteOutlineWidth ?? DEFAULT_WHITE_OUTLINE_WIDTH) + 2
        ) * 2
      : sticker.dieCutBorder !== false
        ? 12
        : 0;
    const width = baseWidth + pad;
    const ratio = baseWidth <= 160 ? 0.92 : baseWidth >= 300 ? 0.5 : 0.66;
    return {
      width,
      height: Math.round(baseWidth * ratio) + pad,
    };
  }

  if (sticker.shape === "polaroid") {
    const width = sticker.width ?? 228;
    return {
      width,
      height: Math.round(width * 0.75 + 78),
    };
  }

  if (sticker.shape === "ticket") {
    const width = sticker.width ?? 238;
    return {
      width,
      height: sticker.subtitle ? 156 : 132,
    };
  }

  if (
    sticker.shape === "starburst" ||
    sticker.shape === "blob" ||
    sticker.shape === "pill"
  ) {
    const spec = VECTOR_SHAPES[sticker.shape];
    const width = sticker.width ?? spec.width;
    return {
      width,
      height: Math.round(spec.height * (width / spec.width)),
    };
  }

  const width = sticker.width ?? 264;
  return {
    width,
    height: Math.round(176 * (width / 264)),
  };
}

function rotatedHalfExtents(
  rawW: number,
  rawH: number,
  rotationDeg: number
): { halfW: number; halfH: number } {
  const rad = (rotationDeg * Math.PI) / 180;
  const cos = Math.abs(Math.cos(rad));
  const sin = Math.abs(Math.sin(rad));
  const rotW = rawW * cos + rawH * sin;
  const rotH = rawW * sin + rawH * cos;
  return {
    halfW: (rawW * 0.14 + rotW * 0.86) / 2,
    halfH: (rawH * 0.14 + rotH * 0.86) / 2,
  };
}

function rayExitDistance(
  cos: number,
  sin: number,
  halfW: number,
  halfH: number
): number {
  const absCos = Math.abs(cos);
  const absSin = Math.abs(sin);
  const tx = absCos > 1e-6 ? halfW / absCos : Infinity;
  const ty = absSin > 1e-6 ? halfH / absSin : Infinity;
  return Math.min(tx, ty);
}

/**
 * Arranges stickers on every opening with randomized positions and rotations
 * clustered closely around the central editorial statement while avoiding overlaps
 * and preserving negative space.
 */
export function generateDeskLayout(
  stickers: CanvasSticker[],
  options?: DeskLayoutOptions
): Record<string, StickerPlacement> {
  const rng = options?.rng ?? Math.random;
  const vpW = clamp(options?.viewportWidth ?? 1440, 768, 2200);
  const vpH = clamp(options?.viewportHeight ?? 900, 600, 1300);
  const canvasW = vpW * DESK_CANVAS_SCALE;
  const canvasH = vpH * DESK_CANVAS_SCALE;

  // Hard exclusion zone protecting the central editorial statement
  const clearHalfW = Math.min(288, vpW * 0.34) + 48;
  const clearHalfH = 180;

  // Tight outer leash keeping the cluster close to the center
  const countScale = Math.sqrt(Math.max(1, stickers.length) / 14);
  const maxCanvasHalfW = canvasW / 2 - 24;
  const maxCanvasHalfH = canvasH / 2 - 24;

  const primaryLeashW = Math.min(maxCanvasHalfW, (clearHalfW + 455) * countScale);
  const primaryLeashH = Math.min(maxCanvasHalfH, (clearHalfH + 335) * countScale);
  const secondaryLeashW = (primaryLeashW + maxCanvasHalfW) / 2;
  const secondaryLeashH = (primaryLeashH + maxCanvasHalfH) / 2;

  const leashPasses = [
    { halfW: primaryLeashW, halfH: primaryLeashH },
    { halfW: secondaryLeashW, halfH: secondaryLeashH },
    { halfW: maxCanvasHalfW, halfH: maxCanvasHalfH },
  ];

  // Two open radial lanes per opening so negative space feels intentional
  const pocket1 = rng() * Math.PI * 2;
  const pocket2 = (pocket1 + Math.PI * (0.75 + rng() * 0.5)) % (Math.PI * 2);

  const items = stickers
    .map((sticker) => {
      const rotation = randomOpeningRotation(rng);
      const { width: rawW, height: rawH } = estimateStickerSize(sticker);
      const { halfW, halfH } = rotatedHalfExtents(rawW, rawH, rotation);
      const sortWeight = rawW * rawH * (0.72 + rng() * 0.56);
      return { sticker, rotation, rawW, rawH, halfW, halfH, sortWeight };
    })
    .sort((a, b) => b.sortWeight - a.sortWeight);

  const placed: PlacedBox[] = [];
  const result: Record<string, StickerPlacement> = {};

  for (const item of items) {
    const { sticker, rotation, rawW, rawH, halfW, halfH } = item;

    let bestCandidate: {
      cx: number;
      cy: number;
      score: number;
      overlaps: boolean;
    } | null = null;

    for (const pass of leashPasses) {
      const outerHalfW = pass.halfW - halfW;
      const outerHalfH = pass.halfH - halfH;
      if (outerHalfW <= 0 || outerHalfH <= 0) continue;

      const innerHalfW = clearHalfW + halfW;
      const innerHalfH = clearHalfH + halfH;

      for (let i = 0; i < CANDIDATES_PER_PASS; i++) {
        const theta = rng() * Math.PI * 2;
        const cos = Math.cos(theta);
        const sin = Math.sin(theta);

        const rMin = rayExitDistance(cos, sin, innerHalfW, innerHalfH);
        const rMax = rayExitDistance(cos, sin, outerHalfW, outerHalfH);
        if (!Number.isFinite(rMin) || !Number.isFinite(rMax) || rMax < rMin) {
          continue;
        }

        const r = rMin + Math.pow(rng(), 1.35) * (rMax - rMin);
        const cx = cos * r;
        const cy = sin * r;

        let score = 0;
        let overlaps = false;
        let minGap = Infinity;

        for (const box of placed) {
          const sepX = Math.abs(cx - box.cx) - (halfW + box.halfW);
          const sepY = Math.abs(cy - box.cy) - (halfH + box.halfH);
          const gap = Math.max(sepX, sepY);
          if (gap < minGap) {
            minGap = gap;
          }
          if (gap < 0) {
            overlaps = true;
            score += 100_000 + (-sepX) * (-sepY) * 10;
          } else if (gap < MIN_STICKER_GAP_PX) {
            score += (MIN_STICKER_GAP_PX - gap) * 120;
          }
        }

        if (placed.length > 0 && Number.isFinite(minGap) && minGap >= 0) {
          score -= Math.min(minGap, 68) * 3.5;
        }

        // Pull stickers comfortably close to the central statement
        score += ((r - rMin) / Math.max(1, rMax - rMin)) * 95;

        // Encourage open negative-space lanes along the two pocket angles
        const pocketDist = Math.min(
          angularDistance(theta, pocket1),
          angularDistance(theta, pocket2)
        );
        if (pocketDist < POCKET_HALF_ANGLE_RAD) {
          score += 140 * (1 - pocketDist / POCKET_HALF_ANGLE_RAD);
        }

        // Soft avoidance of fixed chrome in the default pan=(0,0), zoom=1 viewport
        const leftEdge = cx - halfW;
        const rightEdge = cx + halfW;
        const topEdge = cy - halfH;
        const bottomEdge = cy + halfH;

        const hitsTopLeftBrand =
          leftEdge < -vpW / 2 + 160 && topEdge < -vpH / 2 + 72;
        const hitsTopRightNav =
          rightEdge > vpW / 2 - 220 && topEdge < -vpH / 2 + 72;
        if (hitsTopLeftBrand || hitsTopRightNav) {
          score += 70;
        }

        const hitsBottomSlider =
          leftEdge < 170 && rightEdge > -170 && bottomEdge > vpH / 2 - 76;
        if (hitsBottomSlider) {
          score += 110;
        }

        score += rng() * 25;

        if (!bestCandidate || score < bestCandidate.score) {
          bestCandidate = { cx, cy, score, overlaps };
        }
      }

      if (bestCandidate && !bestCandidate.overlaps) {
        break;
      }
    }

    const chosenCx = bestCandidate?.cx ?? clearHalfW + halfW + 16;
    const chosenCy = bestCandidate?.cy ?? 0;

    placed.push({ cx: chosenCx, cy: chosenCy, halfW, halfH });

    const leftPx = canvasW / 2 + chosenCx - rawW / 2;
    const topPx = canvasH / 2 + chosenCy - rawH / 2;

    const maxLeftPercent = Math.max(1.5, 98.5 - (rawW / canvasW) * 100);
    const maxTopPercent = Math.max(1.5, 98.5 - (rawH / canvasH) * 100);

    result[sticker.id] = {
      leftPercent: round2(clamp((leftPx / canvasW) * 100, 1.5, maxLeftPercent)),
      topPercent: round2(clamp((topPx / canvasH) * 100, 1.5, maxTopPercent)),
      rotation,
    };
  }

  return result;
}
