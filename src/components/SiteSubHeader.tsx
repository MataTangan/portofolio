import Link from "next/link";
import { SITE_PROFILE } from "@/data/portfolio";
import BookmarkNavLink from "./BookmarkNavLink";

interface SiteSubHeaderProps {
  activeRoute?: "desk" | "arsip" | "profil";
}

export default function SiteSubHeader({ activeRoute }: SiteSubHeaderProps) {
  return (
    <header className="no-print sticky top-0 z-40 h-16 bg-[#F5F5F5]/95 px-4 sm:px-8">
      <div className="max-w-7xl mx-auto h-full flex items-start justify-between gap-4">
        <Link
          href="/"
          aria-label={`${SITE_PROFILE.brandName}, return to Studio Desk`}
          className="mt-2.5 inline-flex items-center min-h-[44px] px-1 text-[#111111] hover:text-[#FF5500] font-display text-base sm:text-lg font-semibold tracking-tight transition-colors shrink-0"
        >
          {SITE_PROFILE.brandName}
        </Link>

        <nav
          aria-label="Primary navigation"
          className="pointer-events-none flex items-start gap-2 sm:gap-3"
        >
          <BookmarkNavLink
            href="/"
            label="Desk"
            isActive={activeRoute === "desk"}
          />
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
