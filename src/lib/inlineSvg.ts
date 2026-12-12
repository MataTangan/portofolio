const svgTextCache = new Map<string, string>();
const svgPromiseCache = new Map<string, Promise<string>>();

const PRESENTATION_URL_ATTRS = [
  "fill",
  "stroke",
  "clip-path",
  "mask",
  "filter",
  "marker-start",
  "marker-mid",
  "marker-end",
  "style",
] as const;

const XLINK_NS = "http://www.w3.org/1999/xlink";

export function isSvgUrl(url?: string): boolean {
  if (!url) return false;
  const clean = url.split(/[?#]/)[0] ?? "";
  return clean.toLowerCase().endsWith(".svg");
}

export function getCachedSvgMarkup(url: string): string | undefined {
  return svgTextCache.get(url);
}

export function loadSvgMarkup(url: string): Promise<string> {
  const cached = svgTextCache.get(url);
  if (cached !== undefined) {
    return Promise.resolve(cached);
  }

  const inflight = svgPromiseCache.get(url);
  if (inflight) {
    return inflight;
  }

  const promise = fetch(url)
    .then(async (res) => {
      if (!res.ok) {
        throw new Error(`Failed to fetch SVG (${res.status})`);
      }
      const text = await res.text();
      svgTextCache.set(url, text);
      return text;
    })
    .catch((err) => {
      svgPromiseCache.delete(url);
      throw err;
    });

  svgPromiseCache.set(url, promise);
  return promise;
}

function rewriteUrlReferences(
  value: string,
  idMap: Map<string, string>
): string {
  return value.replace(
    /url\(\s*(['"]?)#([^)'"\s]+)\1\s*\)/g,
    (match, quote: string, rawId: string) => {
      const mapped = idMap.get(rawId);
      if (!mapped) return match;
      return `url(${quote}#${mapped}${quote})`;
    }
  );
}

function scopeCssSelectors(cssText: string, scopeAttr: string): string {
  const clean = cssText.replace(/\/\*[\s\S]*?\*\//g, "");
  let result = "";
  let i = 0;

  while (i < clean.length) {
    const openBrace = clean.indexOf("{", i);
    if (openBrace === -1) {
      result += clean.slice(i);
      break;
    }

    const header = clean.slice(i, openBrace).trim();
    let depth = 1;
    let j = openBrace + 1;
    while (j < clean.length && depth > 0) {
      if (clean[j] === "{") depth += 1;
      else if (clean[j] === "}") depth -= 1;
      j += 1;
    }

    const body = clean.slice(openBrace + 1, j - 1);
    if (!header) {
      i = j;
      continue;
    }

    if (header.startsWith("@")) {
      if (header.startsWith("@media") || header.startsWith("@supports")) {
        result += `${header}{${scopeCssSelectors(body, scopeAttr)}}`;
      } else {
        result += `${header}{${body}}`;
      }
    } else {
      const scopedHeader = header
        .split(",")
        .map((sel) => {
          const s = sel.trim();
          if (!s) return "";
          if (s === "svg" || s === ":root") {
            return `${scopeAttr} svg`;
          }
          if (s.startsWith("svg ") || s.startsWith("svg.")) {
            return `${scopeAttr} ${s}`;
          }
          return `${scopeAttr} ${s}`;
        })
        .filter(Boolean)
        .join(", ");
      result += `${scopedHeader}{${body}}`;
    }

    i = j;
  }

  return result;
}

function parseMaxStrokeWidth(svgEl: SVGSVGElement, cssText: string): number {
  let maxStroke = 0;

  const cssMatches = cssText.matchAll(/stroke-width\s*:\s*([0-9.]+)/gi);
  for (const m of cssMatches) {
    const num = Number.parseFloat(m[1] ?? "0");
    if (Number.isFinite(num) && num > maxStroke) {
      maxStroke = num;
    }
  }

  const all = svgEl.querySelectorAll("*");
  for (const el of all) {
    const attrVal = el.getAttribute("stroke-width");
    if (attrVal) {
      const num = Number.parseFloat(attrVal);
      if (Number.isFinite(num) && num > maxStroke) {
        maxStroke = num;
      }
    }
    const styleVal = el.getAttribute("style");
    if (styleVal) {
      const match = /stroke-width\s*:\s*([0-9.]+)/i.exec(styleVal);
      if (match) {
        const num = Number.parseFloat(match[1] ?? "0");
        if (Number.isFinite(num) && num > maxStroke) {
          maxStroke = num;
        }
      }
    }
  }

  return maxStroke;
}

export function prepareInlineSvg(
  rawSvg: string,
  scopeId: string
): string | null {
  if (typeof window === "undefined") return null;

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

  // Strip dangerous elements and event-handler attributes
  for (const forbidden of Array.from(
    svgEl.querySelectorAll("script, foreignObject")
  )) {
    forbidden.remove();
  }

  const allElements = [svgEl, ...Array.from(svgEl.querySelectorAll("*"))];
  for (const el of allElements) {
    for (const attr of Array.from(el.attributes)) {
      const name = attr.name.toLowerCase();
      if (name.startsWith("on")) {
        el.removeAttribute(attr.name);
        continue;
      }
      if (
        (name === "href" || name === "xlink:href") &&
        attr.value.trim().toLowerCase().startsWith("javascript:")
      ) {
        el.removeAttribute(attr.name);
      }
    }
  }

  // Scope every element id to prevent gradient/clip collisions across stickers
  const idMap = new Map<string, string>();
  for (const el of allElements) {
    const oldId = el.getAttribute("id");
    if (oldId) {
      const nextId = `${scopeId}-${oldId}`;
      idMap.set(oldId, nextId);
      el.setAttribute("id", nextId);
    }
  }

  // Rewrite #id and url(#id) references
  for (const el of allElements) {
    const href = el.getAttribute("href");
    if (href && href.startsWith("#")) {
      const mapped = idMap.get(href.slice(1));
      if (mapped) el.setAttribute("href", `#${mapped}`);
    }

    const xlinkHref =
      el.getAttributeNS(XLINK_NS, "href") || el.getAttribute("xlink:href");
    if (xlinkHref && xlinkHref.startsWith("#")) {
      const mapped = idMap.get(xlinkHref.slice(1));
      if (mapped) {
        if (el.hasAttributeNS(XLINK_NS, "href")) {
          el.setAttributeNS(XLINK_NS, "xlink:href", `#${mapped}`);
        } else {
          el.setAttribute("xlink:href", `#${mapped}`);
        }
      }
    }

    for (const attrName of PRESENTATION_URL_ATTRS) {
      const val = el.getAttribute(attrName);
      if (val && val.includes("url(")) {
        el.setAttribute(attrName, rewriteUrlReferences(val, idMap));
      }
    }
  }

  // Scope <style> rules and gather CSS text for initial stroke padding
  const scopeAttr = `[data-svg-scope="${scopeId}"]`;
  let combinedCss = "";
  for (const styleEl of Array.from(svgEl.querySelectorAll("style"))) {
    const rawCss = styleEl.textContent ?? "";
    const rewrittenCss = rewriteUrlReferences(rawCss, idMap);
    combinedCss += `${rewrittenCss}\n`;
    styleEl.textContent = scopeCssSelectors(rewrittenCss, scopeAttr);
  }

  // Expand initial viewBox to accommodate thick outer strokes before first paint
  let viewBoxVals: [number, number, number, number] | null = null;
  const rawViewBox = svgEl.getAttribute("viewBox");
  if (rawViewBox) {
    const parts = rawViewBox
      .trim()
      .split(/[\s,]+/)
      .map((n) => Number.parseFloat(n));
    if (
      parts.length === 4 &&
      parts.every((n) => Number.isFinite(n)) &&
      parts[2] > 0 &&
      parts[3] > 0
    ) {
      viewBoxVals = [parts[0], parts[1], parts[2], parts[3]];
    }
  } else {
    const w = Number.parseFloat(svgEl.getAttribute("width") ?? "");
    const h = Number.parseFloat(svgEl.getAttribute("height") ?? "");
    if (Number.isFinite(w) && Number.isFinite(h) && w > 0 && h > 0) {
      viewBoxVals = [0, 0, w, h];
    }
  }

  if (viewBoxVals) {
    const maxStroke = parseMaxStrokeWidth(svgEl, combinedCss);
    const pad = maxStroke > 0 ? Math.ceil(maxStroke * 0.55) : 0;
    const [vx, vy, vw, vh] = viewBoxVals;
    svgEl.setAttribute(
      "viewBox",
      `${vx - pad} ${vy - pad} ${vw + pad * 2} ${vh + pad * 2}`
    );
  }

  svgEl.removeAttribute("width");
  svgEl.removeAttribute("height");
  svgEl.setAttribute("width", "100%");
  svgEl.setAttribute("overflow", "visible");
  svgEl.setAttribute("preserveAspectRatio", "xMidYMid meet");
  const existingStyle = svgEl.getAttribute("style");
  svgEl.setAttribute(
    "style",
    `${existingStyle ? `${existingStyle};` : ""}display:block;width:100%;height:auto;overflow:visible;`
  );

  return new XMLSerializer().serializeToString(svgEl);
}

export function fitSvgViewBoxToVisualBounds(svgEl: SVGSVGElement): void {
  if (typeof window === "undefined") return;

  const graphics = svgEl.querySelectorAll<SVGGraphicsElement>(
    "path, circle, ellipse, rect, polygon, polyline, line, text, image"
  );
  if (graphics.length === 0) return;

  const rootScreenCtm = svgEl.getScreenCTM();
  const rootInverse = rootScreenCtm ? rootScreenCtm.inverse() : null;

  let minX = Number.POSITIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;

  for (const el of graphics) {
    if (el.closest("defs, clipPath, mask, pattern, symbol")) {
      continue;
    }

    const computed = window.getComputedStyle(el);
    if (computed.display === "none" || computed.visibility === "hidden") {
      continue;
    }

    let bbox: DOMRect;
    try {
      bbox = el.getBBox();
    } catch {
      continue;
    }

    if (
      !Number.isFinite(bbox.x) ||
      !Number.isFinite(bbox.y) ||
      !Number.isFinite(bbox.width) ||
      !Number.isFinite(bbox.height)
    ) {
      continue;
    }

    const hasStroke =
      computed.stroke &&
      computed.stroke !== "none" &&
      computed.strokeOpacity !== "0";
    const strokeWidth = hasStroke
      ? Number.parseFloat(computed.strokeWidth) || 0
      : 0;

    if (bbox.width === 0 && bbox.height === 0 && strokeWidth === 0) {
      continue;
    }

    const pad =
      strokeWidth > 0
        ? computed.strokeLinejoin === "miter"
          ? strokeWidth * 0.65
          : strokeWidth * 0.55
        : 0;

    const x0 = bbox.x - pad;
    const y0 = bbox.y - pad;
    const x1 = bbox.x + bbox.width + pad;
    const y1 = bbox.y + bbox.height + pad;

    const elScreenCtm = el.getScreenCTM();
    const matrix =
      rootInverse && elScreenCtm ? rootInverse.multiply(elScreenCtm) : null;

    const corners = [
      new DOMPoint(x0, y0),
      new DOMPoint(x1, y0),
      new DOMPoint(x0, y1),
      new DOMPoint(x1, y1),
    ];

    for (const pt of corners) {
      const mapped = matrix ? pt.matrixTransform(matrix) : pt;
      if (Number.isFinite(mapped.x) && Number.isFinite(mapped.y)) {
        if (mapped.x < minX) minX = mapped.x;
        if (mapped.y < minY) minY = mapped.y;
        if (mapped.x > maxX) maxX = mapped.x;
        if (mapped.y > maxY) maxY = mapped.y;
      }
    }
  }

  if (
    !Number.isFinite(minX) ||
    !Number.isFinite(minY) ||
    !Number.isFinite(maxX) ||
    !Number.isFinite(maxY) ||
    maxX <= minX ||
    maxY <= minY
  ) {
    return;
  }

  const margin = 2;
  const vx = minX - margin;
  const vy = minY - margin;
  const vw = maxX - minX + margin * 2;
  const vh = maxY - minY + margin * 2;

  svgEl.setAttribute(
    "viewBox",
    `${vx.toFixed(2)} ${vy.toFixed(2)} ${vw.toFixed(2)} ${vh.toFixed(2)}`
  );
}
