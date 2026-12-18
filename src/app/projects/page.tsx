import type { Metadata } from "next";
import Link from "next/link";
import SiteSubHeader from "@/components/SiteSubHeader";
import ProjectsDirectory from "@/components/ProjectsDirectory";
import { SITE_PROFILE } from "@/data/portfolio";
import { readStickers, readWorks } from "@/lib/archivePagesStore";

export const metadata: Metadata = {
  title: `Projects | ${SITE_PROFILE.deskLabel}`,
  description:
    "Browse every project in the portfolio archive in an organized directory.",
};

export default async function ProjectsPage() {
  const [works, stickers] = await Promise.all([readWorks(), readStickers()]);

  return (
    <div className="min-h-[100dvh] bg-[#F5F5F5] text-[#111111]">
      <SiteSubHeader />

      <main className="max-w-5xl mx-auto px-5 sm:px-8 py-10 sm:py-14 space-y-10">
        <header className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-8 border-b border-[#111111]/15">
          <div className="space-y-2.5 max-w-2xl">
            <p className="font-mono text-xs uppercase tracking-[0.14em] text-[#666666]">
              {SITE_PROFILE.deskLabel} · Selected Works
            </p>
            <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight text-[#111111] leading-[1.12]">
              Project Archive
            </h1>
            <p className="text-sm sm:text-[15px] text-[#666666] leading-relaxed">
              All {works.length} selected works in the portfolio archive. Select
              any card to read its full project brief, deliverables, and tools.
            </p>
          </div>

          <div className="flex flex-wrap gap-3 shrink-0">
            <Link
              href="/arsip"
              className="inline-flex items-center min-h-[44px] px-4 rounded-lg border border-[#111111]/25 hover:border-[#111111] bg-[#FFFFFF] text-xs sm:text-sm font-medium text-[#111111] transition-colors"
            >
              Open Arsip &amp; Experience
            </Link>
          </div>
        </header>

        <ProjectsDirectory works={works} stickers={stickers} />
      </main>
    </div>
  );
}
