import type { StickerTone } from "@/data/portfolio";
import { isSvgUrl, loadSvgMarkup } from "./inlineSvg";
import { STICKER_TONES } from "./stickerShapes";

export interface StickerTooltipColor {
  solid: string;
  gradient: string;
}

const SAMPLE_CANVAS_SIZE = 64;

const ACHROMATIC_SHINY_COLOR: StickerTooltipColor = {
  solid: "#666666",
  gradient: "linear-gradient(180deg, #888888 0%, #666666 54%, #404040 100%)",
};

const tooltipColorCache = new Map<string, StickerTooltipColor>();
const tooltipColorPromiseCache = new Map<string, Promise<StickerTooltipColor>>();

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function parseHexRgb(hex: string): [number, number, number] {
  const clean = hex.replace(/^#/, "");
  const normalized =
    clean.length === 3
      ? clean
          .split("")
          .map((ch) => ch + ch)
          .join("")
      : clean;
  const num = Number.parseInt(normalized, 16);
  if (Number.isNaN(num)) return [27, 25, 23];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function rgbToHex(r: number, g: number, b: number): string {
  const toHex = (v: number) =>
    clamp(Math.round(v), 0, 255).toString(16).padStart(2, "0");
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;

  if (max === min) {
    return [0, 0, l];
  }

  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);

  let h = 0;
  if (max === rn) {
    h = (gn - bn) / d + (gn < bn ? 6 : 0);
  } else if (max === gn) {
    h = (bn - rn) / d + 2;
  } else {
    h = (rn - gn) / d + 4;
  }

  return [h / 6, s, l];
}

function hueToRgb(p: number, q: number, t: number): number {
  let tn = t;
  if (tn < 0) tn += 1;
  if (tn > 1) tn -= 1;
  if (tn < 1 / 6) return p + (q - p) * 6 * tn;
  if (tn < 1 / 2) return q;
  if (tn < 2 / 3) return p + (q - p) * (2 / 3 - tn) * 6;
  return p;
}

function hslToRgb(
  h: number,
  s: number,
  l: number
): [number, number, number] {
  if (s === 0) {
    const v = Math.round(l * 255);
    return [v, v, v];
  }

  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  return [
    Math.round(hueToRgb(p, q, h + 1 / 3) * 255),
    Math.round(hueToRgb(p, q, h) * 255),
    Math.round(hueToRgb(p, q, h - 1 / 3) * 255),
  ];
}

function linearizeChannel(channel255: number): number {
  const c = channel255 / 255;
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

function relativeLuminance([r, g, b]: [number, number, number]): number {
  return (
    0.2126 * linearizeChannel(r) +
    0.7152 * linearizeChannel(g) +
    0.0722 * linearizeChannel(b)
  );
}

/**
 * Saturates and lightens an average RGB color into a luminous specular finish
 * that pops against the die-cut white stroke while remaining legible.
 */
export function makeShinyTooltipColor(
  r: number,
  g: number,
  b: number
): StickerTooltipColor {
  const [h, s, l] = rgbToHsl(r, g, b);

  if (s < 0.08) {
    return ACHROMATIC_SHINY_COLOR;
  }

  const shinyS = clamp(Math.max(s * 1.45, 0.84), 0.84, 0.98);
  let shinyL = clamp(Math.max(l + 0.12, 0.48), 0.48, 0.64);

  while (relativeLuminance(hslToRgb(h, shinyS, shinyL)) > 0.38 && shinyL > 0.34) {
    shinyL -= 0.015;
  }
  while (relativeLuminance(hslToRgb(h, shinyS, shinyL)) < 0.19 && shinyL < 0.68) {
    shinyL += 0.015;
  }

  const [topR, topG, topB] = hslToRgb(
    h,
    clamp(shinyS + 0.04, 0, 1),
    clamp(shinyL + 0.15, 0, 0.82)
  );
  const [midR, midG, midB] = hslToRgb(h, shinyS, shinyL);
  const [botR, botG, botB] = hslToRgb(
    h,
    shinyS,
    clamp(shinyL - 0.09, 0.18, 0.62)
  );

  const topHex = rgbToHex(topR, topG, topB);
  const midHex = rgbToHex(midR, midG, midB);
  const botHex = rgbToHex(botR, botG, botB);

  return {
    solid: midHex,
    gradient: `linear-gradient(180deg, ${topHex} 0%, ${midHex} 52%, ${botHex} 100%)`,
  };
}

export function getToneTooltipColor(tone: StickerTone): StickerTooltipColor {
  const style = STICKER_TONES[tone] ?? STICKER_TONES.cream;
  const [r, g, b] = parseHexRgb(style.bg);
  return makeShinyTooltipColor(r, g, b);
}

export function getCachedStickerTooltipColor(
  imageUrl: string
): StickerTooltipColor | undefined {
  return tooltipColorCache.get(imageUrl);
}

function loadImageElement(src: string, crossOrigin?: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (crossOrigin) {
      img.crossOrigin = crossOrigin;
    }
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load image: ${src}`));
    img.src = src;
  });
}

function computeSvgRasterDimensions(svgEl: SVGSVGElement): {
  width: number;
  height: number;
} {
  const rawViewBox = svgEl.getAttribute("viewBox");
  if (rawViewBox) {
    const parts = rawViewBox
      .trim()
      .split(/[\s,]+/)
      .map((n) => Number.parseFloat(n));
    if (parts.length === 4 && parts[2] > 0 && parts[3] > 0) {
      const aspect = parts[2] / parts[3];
      if (aspect >= 1) {
        return {
          width: SAMPLE_CANVAS_SIZE,
          height: Math.max(1, Math.round(SAMPLE_CANVAS_SIZE / aspect)),
        };
      }
      return {
        width: Math.max(1, Math.round(SAMPLE_CANVAS_SIZE * aspect)),
        height: SAMPLE_CANVAS_SIZE,
      };
    }
  }

  const rawW = Number.parseFloat(svgEl.getAttribute("width") ?? "");
  const rawH = Number.parseFloat(svgEl.getAttribute("height") ?? "");
  if (Number.isFinite(rawW) && Number.isFinite(rawH) && rawW > 0 && rawH > 0) {
    const aspect = rawW / rawH;
    if (aspect >= 1) {
      return {
        width: SAMPLE_CANVAS_SIZE,
        height: Math.max(1, Math.round(SAMPLE_CANVAS_SIZE / aspect)),
      };
    }
    return {
      width: Math.max(1, Math.round(SAMPLE_CANVAS_SIZE * aspect)),
      height: SAMPLE_CANVAS_SIZE,
    };
  }

  return { width: SAMPLE_CANVAS_SIZE, height: SAMPLE_CANVAS_SIZE };
}

async function sampleImagePixels(
  imageUrl: string
): Promise<Uint8ClampedArray | null> {
  if (typeof window === "undefined" || typeof document === "undefined") {
    return null;
  }

  const canvas = document.createElement("canvas");
  canvas.width = SAMPLE_CANVAS_SIZE;
  canvas.height = SAMPLE_CANVAS_SIZE;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) return null;

  if (isSvgUrl(imageUrl)) {
    const rawSvg = await loadSvgMarkup(imageUrl);
    const parser = new DOMParser();
    const doc = parser.parseFromString(rawSvg, "image/svg+xml");
    if (doc.querySelector("parsererror")) {
      return null;
    }

    const root = doc.documentElement;
    if (!root || root.tagName.toLowerCase() !== "svg") {
      return null;
    }

    const svgEl = root as unknown as SVGSVGElement;
    for (const outline of Array.from(
      svgEl.querySelectorAll('[data-sticker-outline="true"]')
    )) {
      outline.remove();
    }

    const { width, height } = computeSvgRasterDimensions(svgEl);
    svgEl.setAttribute("width", String(width));
    svgEl.setAttribute("height", String(height));

    const serialized = new XMLSerializer().serializeToString(svgEl);
    const blob = new Blob([serialized], {
      type: "image/svg+xml;charset=utf-8",
    });
    const objectUrl = URL.createObjectURL(blob);

    try {
      const img = await loadImageElement(objectUrl);
      ctx.clearRect(0, 0, SAMPLE_CANVAS_SIZE, SAMPLE_CANVAS_SIZE);
      const dx = Math.floor((SAMPLE_CANVAS_SIZE - width) / 2);
      const dy = Math.floor((SAMPLE_CANVAS_SIZE - height) / 2);
      ctx.drawImage(img, dx, dy, width, height);
      return ctx.getImageData(0, 0, SAMPLE_CANVAS_SIZE, SAMPLE_CANVAS_SIZE).data;
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  }

  let isCrossOrigin = false;
  try {
    const resolved = new URL(imageUrl, window.location.href);
    isCrossOrigin = resolved.origin !== window.location.origin;
  } catch {
    isCrossOrigin = false;
  }

  const img = await loadImageElement(
    imageUrl,
    isCrossOrigin ? "anonymous" : undefined
  );
  const natW = img.naturalWidth || SAMPLE_CANVAS_SIZE;
  const natH = img.naturalHeight || SAMPLE_CANVAS_SIZE;
  const scale = Math.min(SAMPLE_CANVAS_SIZE / natW, SAMPLE_CANVAS_SIZE / natH);
  const drawW = Math.max(1, Math.round(natW * scale));
  const drawH = Math.max(1, Math.round(natH * scale));
  const dx = Math.floor((SAMPLE_CANVAS_SIZE - drawW) / 2);
  const dy = Math.floor((SAMPLE_CANVAS_SIZE - drawH) / 2);

  ctx.clearRect(0, 0, SAMPLE_CANVAS_SIZE, SAMPLE_CANVAS_SIZE);
  ctx.drawImage(img, dx, dy, drawW, drawH);
  return ctx.getImageData(0, 0, SAMPLE_CANVAS_SIZE, SAMPLE_CANVAS_SIZE).data;
}

function averageTooltipColorFromPixels(
  data: Uint8ClampedArray,
  fallbackTone: StickerTone
): StickerTooltipColor {
  let chromaR = 0;
  let chromaG = 0;
  let chromaB = 0;
  let chromaCount = 0;

  let nonWhiteR = 0;
  let nonWhiteG = 0;
  let nonWhiteB = 0;
  let nonWhiteCount = 0;

  let opaqueR = 0;
  let opaqueG = 0;
  let opaqueB = 0;
  let opaqueCount = 0;

  for (let i = 0; i < data.length; i += 4) {
    const a = data[i + 3];
    if (a < 140) continue;

    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const [, s, l] = rgbToHsl(r, g, b);

    opaqueR += r;
    opaqueG += g;
    opaqueB += b;
    opaqueCount += 1;

    if (l <= 0.93) {
      nonWhiteR += r;
      nonWhiteG += g;
      nonWhiteB += b;
      nonWhiteCount += 1;
    }

    if (s >= 0.12 && l >= 0.08 && l <= 0.9) {
      chromaR += r;
      chromaG += g;
      chromaB += b;
      chromaCount += 1;
    }
  }

  if (opaqueCount === 0) {
    return getToneTooltipColor(fallbackTone);
  }

  if (chromaCount >= 12 || chromaCount >= opaqueCount * 0.01) {
    return makeShinyTooltipColor(
      chromaR / chromaCount,
      chromaG / chromaCount,
      chromaB / chromaCount
    );
  }

  if (nonWhiteCount > 0) {
    return makeShinyTooltipColor(
      nonWhiteR / nonWhiteCount,
      nonWhiteG / nonWhiteCount,
      nonWhiteB / nonWhiteCount
    );
  }

  return makeShinyTooltipColor(
    opaqueR / opaqueCount,
    opaqueG / opaqueCount,
    opaqueB / opaqueCount
  );
}

export async function extractStickerTooltipColor(
  imageUrl: string,
  fallbackTone: StickerTone
): Promise<StickerTooltipColor> {
  const cached = tooltipColorCache.get(imageUrl);
  if (cached) return cached;

  const inflight = tooltipColorPromiseCache.get(imageUrl);
  if (inflight) return inflight;

  const promise = (async () => {
    try {
      const pixels = await sampleImagePixels(imageUrl);
      const color = pixels
        ? averageTooltipColorFromPixels(pixels, fallbackTone)
        : getToneTooltipColor(fallbackTone);
      tooltipColorCache.set(imageUrl, color);
      return color;
    } catch {
      const fallback = getToneTooltipColor(fallbackTone);
      tooltipColorCache.set(imageUrl, fallback);
      return fallback;
    } finally {
      tooltipColorPromiseCache.delete(imageUrl);
    }
  })();

  tooltipColorPromiseCache.set(imageUrl, promise);
  return promise;
}
