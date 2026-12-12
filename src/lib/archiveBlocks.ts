export type ImageAspectPreset = "natural" | "16:9" | "4:3" | "1:1" | "3:4";

export type GridAspectPreset = "4:3" | "1:1" | "16:9" | "3:4";

export type ImageFocalPoint = "center" | "top" | "bottom";

export interface ImageSlot {
  url: string;
  alt: string;
  caption?: string;
  focalPoint?: ImageFocalPoint;
}

export type ArchiveBlock =
  | {
      id: string;
      type: "heading";
      level: 2 | 3;
      text: string;
    }
  | {
      id: string;
      type: "paragraph";
      text: string;
    }
  | {
      id: string;
      type: "list";
      items: string[];
    }
  | {
      id: string;
      type: "quote";
      text: string;
      attribution?: string;
    }
  | {
      id: string;
      type: "image";
      url: string;
      alt: string;
      caption?: string;
      aspect: ImageAspectPreset;
      focalPoint?: ImageFocalPoint;
    }
  | {
      id: string;
      type: "image-grid";
      aspect: GridAspectPreset;
      items: [ImageSlot, ImageSlot];
    }
  | {
      id: string;
      type: "divider";
    };

export interface WorkArchivePage {
  blocks: ArchiveBlock[];
  updatedAt?: string;
}

export type ArchivePagesMap = Record<string, WorkArchivePage>;

export const IMAGE_ASPECT_OPTIONS: Array<{
  value: ImageAspectPreset;
  label: string;
}> = [
  { value: "natural", label: "Natural" },
  { value: "16:9", label: "16:9" },
  { value: "4:3", label: "4:3" },
  { value: "1:1", label: "1:1" },
  { value: "3:4", label: "3:4" },
];

export const GRID_ASPECT_OPTIONS: Array<{
  value: GridAspectPreset;
  label: string;
}> = [
  { value: "4:3", label: "4:3" },
  { value: "1:1", label: "1:1" },
  { value: "16:9", label: "16:9" },
  { value: "3:4", label: "3:4" },
];

export const FOCAL_POINT_OPTIONS: Array<{
  value: ImageFocalPoint;
  label: string;
}> = [
  { value: "top", label: "Top" },
  { value: "center", label: "Center" },
  { value: "bottom", label: "Bottom" },
];

export function getAspectFrameClass(aspect: ImageAspectPreset): string {
  switch (aspect) {
    case "16:9":
      return "aspect-video";
    case "4:3":
      return "aspect-[4/3]";
    case "1:1":
      return "aspect-square";
    case "3:4":
      return "aspect-[3/4]";
    case "natural":
      return "";
  }
}

export function getFocalPointClass(focalPoint?: ImageFocalPoint): string {
  switch (focalPoint) {
    case "top":
      return "object-top";
    case "bottom":
      return "object-bottom";
    default:
      return "object-center";
  }
}

function generateBlockId(): string {
  return `blk-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

export function createBlock(type: ArchiveBlock["type"]): ArchiveBlock {
  const id = generateBlockId();
  switch (type) {
    case "heading":
      return { id, type: "heading", level: 2, text: "" };
    case "paragraph":
      return { id, type: "paragraph", text: "" };
    case "list":
      return { id, type: "list", items: [""] };
    case "quote":
      return { id, type: "quote", text: "", attribution: "" };
    case "image":
      return {
        id,
        type: "image",
        url: "",
        alt: "",
        caption: "",
        aspect: "4:3",
        focalPoint: "center",
      };
    case "image-grid":
      return {
        id,
        type: "image-grid",
        aspect: "4:3",
        items: [
          { url: "", alt: "", caption: "", focalPoint: "center" },
          { url: "", alt: "", caption: "", focalPoint: "center" },
        ],
      };
    case "divider":
      return { id, type: "divider" };
  }
}

const IMAGE_ASPECT_SET = new Set<ImageAspectPreset>([
  "natural",
  "16:9",
  "4:3",
  "1:1",
  "3:4",
]);
const GRID_ASPECT_SET = new Set<GridAspectPreset>([
  "4:3",
  "1:1",
  "16:9",
  "3:4",
]);
const FOCAL_POINT_SET = new Set<ImageFocalPoint>(["center", "top", "bottom"]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function sanitizeImageSlot(raw: unknown): ImageSlot | null {
  if (!isRecord(raw)) return null;
  if (typeof raw.url !== "string" || typeof raw.alt !== "string") return null;

  const slot: ImageSlot = {
    url: raw.url.trim(),
    alt: raw.alt,
  };

  if (typeof raw.caption === "string" && raw.caption.length > 0) {
    slot.caption = raw.caption;
  }
  if (
    typeof raw.focalPoint === "string" &&
    FOCAL_POINT_SET.has(raw.focalPoint as ImageFocalPoint)
  ) {
    slot.focalPoint = raw.focalPoint as ImageFocalPoint;
  } else {
    slot.focalPoint = "center";
  }

  return slot;
}

export function sanitizeArchiveBlocks(input: unknown): ArchiveBlock[] | null {
  if (!Array.isArray(input)) return null;

  const result: ArchiveBlock[] = [];

  for (const raw of input) {
    if (!isRecord(raw) || typeof raw.type !== "string") {
      return null;
    }

    const id =
      typeof raw.id === "string" && raw.id.trim().length > 0
        ? raw.id.trim()
        : generateBlockId();

    switch (raw.type) {
      case "heading": {
        if (typeof raw.text !== "string") return null;
        const level = raw.level === 3 ? 3 : raw.level === 2 ? 2 : null;
        if (level === null) return null;
        result.push({ id, type: "heading", level, text: raw.text });
        break;
      }
      case "paragraph": {
        if (typeof raw.text !== "string") return null;
        result.push({ id, type: "paragraph", text: raw.text });
        break;
      }
      case "list": {
        if (!Array.isArray(raw.items)) return null;
        if (!raw.items.every((item) => typeof item === "string")) return null;
        result.push({ id, type: "list", items: raw.items });
        break;
      }
      case "quote": {
        if (typeof raw.text !== "string") return null;
        const quoteBlock: ArchiveBlock = {
          id,
          type: "quote",
          text: raw.text,
        };
        if (typeof raw.attribution === "string" && raw.attribution.length > 0) {
          quoteBlock.attribution = raw.attribution;
        }
        result.push(quoteBlock);
        break;
      }
      case "image": {
        if (typeof raw.url !== "string" || typeof raw.alt !== "string") {
          return null;
        }
        if (
          typeof raw.aspect !== "string" ||
          !IMAGE_ASPECT_SET.has(raw.aspect as ImageAspectPreset)
        ) {
          return null;
        }
        const focalPoint =
          typeof raw.focalPoint === "string" &&
          FOCAL_POINT_SET.has(raw.focalPoint as ImageFocalPoint)
            ? (raw.focalPoint as ImageFocalPoint)
            : "center";
        const imageBlock: ArchiveBlock = {
          id,
          type: "image",
          url: raw.url.trim(),
          alt: raw.alt,
          aspect: raw.aspect as ImageAspectPreset,
          focalPoint,
        };
        if (typeof raw.caption === "string" && raw.caption.length > 0) {
          imageBlock.caption = raw.caption;
        }
        result.push(imageBlock);
        break;
      }
      case "image-grid": {
        if (
          typeof raw.aspect !== "string" ||
          !GRID_ASPECT_SET.has(raw.aspect as GridAspectPreset)
        ) {
          return null;
        }
        if (!Array.isArray(raw.items) || raw.items.length !== 2) return null;
        const first = sanitizeImageSlot(raw.items[0]);
        const second = sanitizeImageSlot(raw.items[1]);
        if (!first || !second) return null;
        result.push({
          id,
          type: "image-grid",
          aspect: raw.aspect as GridAspectPreset,
          items: [first, second],
        });
        break;
      }
      case "divider": {
        result.push({ id, type: "divider" });
        break;
      }
      default:
        return null;
    }
  }

  return result;
}
