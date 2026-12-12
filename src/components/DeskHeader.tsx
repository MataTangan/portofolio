"use client";

import { SITE_PROFILE } from "@/data/portfolio";
import BookmarkNavLink from "./BookmarkNavLink";

interface DeskHeaderProps {
  onResetFocus: () => void;
}

export default function DeskHeader({ onResetFocus }: DeskHeaderProps) {
  return (
    <header className="fixed top-0 left-0 right-0 z-40 pointer-events-none px-4 sm:px-8">
      <div className="max-w-7xl mx-auto flex items-start justify-between gap-4">
        <button
          type="button"
          onClick={onResetFocus}
          className="pointer-events-auto mt-1.5 sm:mt-2 inline-flex items-center min-h-[44px] px-1 text-[#1B1917] hover:text-[#B83B22] font-display text-base sm:text-lg font-semibold tracking-tight transition-colors shrink-0 cursor-pointer"
        >
          {SITE_PROFILE.brandName}
        </button>

        <nav
          aria-label="Primary desk navigation"
          className="pointer-events-none flex items-start gap-2 sm:gap-3"
        >
          <BookmarkNavLink href="/arsip" label="Arsip" />
          <BookmarkNavLink href="/profil" label="Profil" />
        </nav>
      </div>
    </header>
  );
}
