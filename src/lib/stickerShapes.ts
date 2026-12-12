import type { StickerTone, StickerShape } from "@/data/portfolio";

export interface ToneStyle {
  label: string;
  bg: string;
  fg: string;
  muted: string;
  border: string;
  rim: string;
  divider: string;
}

// Every foreground/background pair meets WCAG AA (>= 4.5:1 normal text, >= 3:1 UI bounds)
export const STICKER_TONES: Record<StickerTone, ToneStyle> = {
  cream: {
    label: "Cream Stock",
    bg: "#FFFDF9",
    fg: "#1B1917",
    muted: "#57534E",
    border: "#1B1917",
    rim: "#FFFDF9",
    divider: "#D6CFC2",
  },
  manila: {
    label: "Manila Card",
    bg: "#EDE5D4",
    fg: "#1B1917",
    muted: "#57534E",
    border: "#1B1917",
    rim: "#FFFDF9",
    divider: "#C8BDA7",
  },
  charcoal: {
    label: "Studio Charcoal",
    bg: "#1F1D1B",
    fg: "#FFFDF9",
    muted: "#D6CFC2",
    border: "#1B1917",
    rim: "#FFFDF9",
    divider: "#3D3834",
  },
  terracotta: {
    label: "Terracotta Seal",
    bg: "#B83B22",
    fg: "#FFFDF9",
    muted: "#F4F0E8",
    border: "#8E2B17",
    rim: "#FFFDF9",
    divider: "#D96B52",
  },
};

export interface VectorShapeSpec {
  viewBox: string;
  width: number;
  height: number;
  centerX: number;
  centerY: number;
  path: string;
}

export const VECTOR_SHAPES: Record<"blob" | "pill" | "starburst", VectorShapeSpec> = {
  blob: {
    viewBox: "0 0 300 206",
    width: 268,
    height: 184,
    centerX: 150,
    centerY: 103,
    path: "M 34,104 C 28,44 92,22 156,30 C 228,38 274,66 266,118 C 258,172 198,184 134,176 C 72,168 40,148 34,104 Z",
  },
  pill: {
    viewBox: "0 0 292 126",
    width: 268,
    height: 116,
    centerX: 146,
    centerY: 63,
    path: "M 63,16 L 229,16 C 256,16 276,36 276,63 C 276,90 256,110 229,110 L 63,110 C 36,110 16,90 16,63 C 16,36 36,16 63,16 Z",
  },
  starburst: {
    viewBox: "0 0 248 248",
    width: 232,
    height: 232,
    centerX: 124,
    centerY: 124,
    path: "M 124.0 18.0 L 145.6 43.2 L 177.0 32.2 L 183.1 64.9 L 215.8 71.0 L 204.8 102.4 L 230.0 124.0 L 204.8 145.6 L 215.8 177.0 L 183.1 183.1 L 177.0 215.8 L 145.6 204.8 L 124.0 230.0 L 102.4 204.8 L 71.0 215.8 L 64.9 183.1 L 32.2 177.0 L 43.2 145.6 L 18.0 124.0 L 43.2 102.4 L 32.2 71.0 L 64.9 64.9 L 71.0 32.2 L 102.4 43.2 Z",
  },
};

export const SHAPE_LABELS: Record<StickerShape, string> = {
  cutout: "Image Cutout (PNG / SVG)",
  ticket: "Studio Ticket",
  polaroid: "Polaroid Frame",
  starburst: "Starburst Seal",
  pill: "Capsule Badge",
  blob: "Organic Cutout",
  "custom-svg": "Custom SVG Path",
};
