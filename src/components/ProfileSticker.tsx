"use client";

import { useRef, useState } from "react";
import {
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
  useVelocity,
} from "framer-motion";
import type { CanvasSticker } from "@/data/portfolio";
import { StickerGraphic } from "./StickerItem";

interface ProfileStickerProps {
  imageUrl: string;
  alt: string;
}

export default function ProfileSticker({ imageUrl, alt }: ProfileStickerProps) {
  const prefersReducedMotion = useReducedMotion();
  const [isDragging, setIsDragging] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const x = useMotionValue(0);
  const y = useMotionValue(0);

  const xVelocity = useVelocity(x);
  const rawTilt = useTransform(xVelocity, [-1200, 0, 1200], [-10, 0, 10]);
  const tilt = useSpring(rawTilt, { stiffness: 260, damping: 22 });

  const sticker: CanvasSticker = {
    id: "profile-photo-sticker",
    index: "00",
    title: alt,
    category: "Branding",
    year: "2026",
    imageUrl,
    shape: "cutout",
    tone: "cream",
    leftPercent: 0,
    topPercent: 0,
    width: 280,
    rotation: -2,
    whiteOutline: true,
    whiteOutlineWidth: 20,
    dieCutBorder: true,
  };

  return (
    <div
      ref={containerRef}
      className="relative shrink-0 flex items-center justify-center w-full max-w-[260px] sm:max-w-[280px] md:w-[290px] select-none"
    >
      <motion.div
        drag={!prefersReducedMotion}
        dragElastic={0.16}
        dragMomentum={true}
        dragTransition={{ bounceStiffness: 240, bounceDamping: 22 }}
        style={{
          x,
          y,
          rotate: prefersReducedMotion ? -2 : tilt,
          zIndex: isDragging ? 40 : 10,
        }}
        initial={{ rotate: -2 }}
        whileHover={
          prefersReducedMotion
            ? undefined
            : {
                scale: 1.03,
                rotate: 0,
                transition: { type: "spring", stiffness: 320, damping: 20 },
              }
        }
        whileDrag={
          prefersReducedMotion
            ? undefined
            : {
                scale: 1.06,
                transition: { type: "spring", stiffness: 360, damping: 24 },
              }
        }
        onDragStart={() => setIsDragging(true)}
        onDragEnd={() => setIsDragging(false)}
        className={`relative touch-none ${
          prefersReducedMotion
            ? ""
            : isDragging
              ? "cursor-grabbing"
              : "cursor-grab"
        }`}
        aria-label={alt}
      >
        <div
          className={`transition-shadow duration-200 ${
            isDragging
              ? "drop-shadow-[0_18px_28px_rgba(27,25,23,0.28)]"
              : "drop-shadow-[0_8px_14px_rgba(27,25,23,0.16)]"
          }`}
        >
          <StickerGraphic sticker={sticker} />
        </div>
      </motion.div>
    </div>
  );
}
