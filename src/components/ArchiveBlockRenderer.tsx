import type { ReactNode } from "react";
import {
  getAspectFrameClass,
  getFocalPointClass,
  type ArchiveBlock,
  type ImageSlot,
} from "@/lib/archiveBlocks";

interface ArchiveBlockRendererProps {
  blocks: ArchiveBlock[];
}

function isSafeHref(href: string): boolean {
  const trimmed = href.trim();
  return (
    trimmed.startsWith("https://") ||
    trimmed.startsWith("http://") ||
    trimmed.startsWith("/") ||
    trimmed.startsWith("mailto:")
  );
}

/**
 * Pure-React inline formatter supporting **bold**, *italic*, and [label](url).
 * Unrecognized syntax renders as plain text with zero HTML injection.
 */
function renderInlineText(text: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  const tokenRegex =
    /(\*\*[^*\n]+?\*\*|\*[^*\n]+?\*|\[[^\]\n]+?\]\([^)\s]+?\))/g;

  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let keyCounter = 0;

  while ((match = tokenRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }

    const token = match[0];
    const key = `tok-${keyCounter++}`;

    if (token.startsWith("**") && token.endsWith("**")) {
      nodes.push(
        <strong key={key} className="font-semibold text-[#1B1917]">
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith("*") && token.endsWith("*")) {
      nodes.push(
        <em key={key} className="italic">
          {token.slice(1, -1)}
        </em>
      );
    } else if (token.startsWith("[")) {
      const closeBracket = token.indexOf("](");
      if (closeBracket !== -1) {
        const label = token.slice(1, closeBracket);
        const href = token.slice(closeBracket + 2, -1);
        if (isSafeHref(href)) {
          const isExternal =
            href.startsWith("https://") || href.startsWith("http://");
          nodes.push(
            <a
              key={key}
              href={href}
              target={isExternal ? "_blank" : undefined}
              rel={isExternal ? "noopener noreferrer" : undefined}
              className="text-[#B83B22] underline underline-offset-4 hover:text-[#9A2E18] transition-colors"
            >
              {label}
            </a>
          );
        } else {
          nodes.push(token);
        }
      } else {
        nodes.push(token);
      }
    }

    lastIndex = match.index + token.length;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }

  return nodes;
}

function ImageSlotFigure({
  slot,
  aspectClass,
}: {
  slot: ImageSlot;
  aspectClass: string;
}) {
  const hasUrl = slot.url.trim().length > 0;

  return (
    <figure className="space-y-2 min-w-0">
      {hasUrl ? (
        <div
          className={`w-full ${aspectClass} rounded-[10px] border border-[#1B1917]/10 bg-[#F4F0E8]/60 overflow-hidden`}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={slot.url}
            alt={slot.alt}
            className={`w-full h-full object-cover ${getFocalPointClass(slot.focalPoint)} block`}
          />
        </div>
      ) : (
        <div
          className={`w-full ${aspectClass} rounded-[10px] border border-dashed border-[#1B1917]/20 bg-[#F4F0E8]/40 flex items-center justify-center p-4 text-center`}
        >
          <span className="text-[13px] text-[#57534E]">
            Image slot — add an image in Edit mode
          </span>
        </div>
      )}

      {slot.caption && (
        <figcaption className="text-[13px] text-[#57534E] leading-relaxed">
          {slot.caption}
        </figcaption>
      )}
    </figure>
  );
}

export default function ArchiveBlockRenderer({
  blocks,
}: ArchiveBlockRendererProps) {
  return (
    <div className="space-y-6">
      {blocks.map((block) => {
        switch (block.type) {
          case "heading":
            if (block.level === 3) {
              return (
                <h3
                  key={block.id}
                  className="font-display text-lg font-medium tracking-tight text-[#1B1917] pt-2"
                >
                  {block.text}
                </h3>
              );
            }
            return (
              <h2
                key={block.id}
                className="font-display text-xl sm:text-2xl font-medium tracking-tight text-[#1B1917] pt-3"
              >
                {block.text}
              </h2>
            );

          case "paragraph":
            return (
              <p
                key={block.id}
                className="text-[15px] sm:text-[16px] text-[#1B1917] leading-[1.75] whitespace-pre-line"
              >
                {renderInlineText(block.text)}
              </p>
            );

          case "list":
            return (
              <ul
                key={block.id}
                className="space-y-2 text-[15px] text-[#1B1917] leading-[1.7]"
              >
                {block.items
                  .filter((item) => item.trim().length > 0)
                  .map((item, idx) => (
                    <li
                      key={`${block.id}-item-${idx}`}
                      className="flex items-start gap-2.5"
                    >
                      <span
                        className="w-1.5 h-1.5 rounded-full bg-[#B83B22] mt-2.5 shrink-0"
                        aria-hidden="true"
                      />
                      <span className="min-w-0">{renderInlineText(item)}</span>
                    </li>
                  ))}
              </ul>
            );

          case "quote":
            return (
              <blockquote
                key={block.id}
                className="border-l-2 border-[#B83B22] pl-4 py-1.5 bg-[#F4F0E8]/50 rounded-r-[8px] space-y-1.5"
              >
                <p className="text-[15px] sm:text-[16px] italic text-[#1B1917] leading-[1.7] whitespace-pre-line">
                  {renderInlineText(block.text)}
                </p>
                {block.attribution && (
                  <footer className="text-[13px] text-[#57534E]">
                    — {block.attribution}
                  </footer>
                )}
              </blockquote>
            );

          case "image": {
            const hasUrl = block.url.trim().length > 0;
            const aspectClass = getAspectFrameClass(block.aspect);

            return (
              <figure key={block.id} className="space-y-2">
                {!hasUrl ? (
                  <div
                    className={`w-full ${aspectClass || "min-h-[180px]"} rounded-[10px] border border-dashed border-[#1B1917]/20 bg-[#F4F0E8]/40 flex items-center justify-center p-6 text-center`}
                  >
                    <span className="text-[13px] text-[#57534E]">
                      Image slot — add an image in Edit mode
                    </span>
                  </div>
                ) : block.aspect === "natural" ? (
                  <div className="w-full rounded-[10px] border border-[#1B1917]/10 bg-[#F4F0E8]/60 overflow-hidden flex items-center justify-center">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={block.url}
                      alt={block.alt}
                      className="w-full max-h-[560px] object-contain block"
                    />
                  </div>
                ) : (
                  <div
                    className={`w-full ${aspectClass} rounded-[10px] border border-[#1B1917]/10 bg-[#F4F0E8]/60 overflow-hidden`}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={block.url}
                      alt={block.alt}
                      className={`w-full h-full object-cover ${getFocalPointClass(block.focalPoint)} block`}
                    />
                  </div>
                )}

                {block.caption && (
                  <figcaption className="text-[13px] text-[#57534E] leading-relaxed">
                    {block.caption}
                  </figcaption>
                )}
              </figure>
            );
          }

          case "image-grid": {
            const gridAspectClass = getAspectFrameClass(block.aspect);
            return (
              <div
                key={block.id}
                className="grid grid-cols-1 sm:grid-cols-2 gap-4"
              >
                <ImageSlotFigure
                  slot={block.items[0]}
                  aspectClass={gridAspectClass}
                />
                <ImageSlotFigure
                  slot={block.items[1]}
                  aspectClass={gridAspectClass}
                />
              </div>
            );
          }

          case "divider":
            return (
              <hr
                key={block.id}
                className="border-0 border-t border-[#1B1917]/12 my-2"
              />
            );
        }
      })}
    </div>
  );
}
