import Link from "next/link";
import { SITE_PROFILE } from "@/data/portfolio";
import BookmarkNavLink from "./BookmarkNavLink";

interface SiteSubHeaderProps {
  activeRoute?: "arsip" | "profil";
}

export default function SiteSubHeader({ activeRoute }: SiteSubHeaderProps) {
  return (
    <header className="no-print sticky top-0 z-40 h-16 bg-[#F4F0E8]/95 border-b border-[#1B1917]/15 px-4 sm:px-8">
      <div className="max-w-5xl mx-auto h-full flex items-start justify-between gap-4">
        <Link
          href="/"
          aria-label={`${SITE_PROFILE.brandName}, return to Studio Desk`}
          className="mt-2.5 inline-flex items-center min-h-[44px] px-1 text-[#1B1917] hover:text-[#B83B22] font-display text-base sm:text-lg font-semibold tracking-tight transition-colors shrink-0"
        >
          {SITE_PROFILE.brandName}
        </Link>

        <nav
          aria-label="Primary navigation"
          className="pointer-events-none flex items-start gap-2 sm:gap-3"
        >
          <BookmarkNavLink
            href="/arsip"
            label="Arsip"
            isActive={activeRoute === "arsip"}
          />
          <BookmarkNavLink
            href="/profil"
            label="Profil"
            isActive={activeRoute === "profil"}
          />
        </nav>
      </div>
    </header>
  );
}
