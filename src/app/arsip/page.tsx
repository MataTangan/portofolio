import { Suspense } from "react";
import type { Metadata } from "next";
import IndexCurriculum from "@/components/IndexCurriculum";
import SiteSubHeader from "@/components/SiteSubHeader";
import { SITE_PROFILE, type SiteProfile } from "@/data/portfolio";
import {
  readArchivePages,
  readExperiences,
  readStickers,
  readWorks,
} from "@/lib/archivePagesStore";

export const metadata: Metadata = {
  title: `Arsip | ${SITE_PROFILE.deskLabel}`,
  description:
    "Minimalist file-browser archive of selected works, professional experience, and community work.",
};

export default async function ArsipPage() {
  const [initialWorkPages, initialWorks, initialExperiences, initialStickers] =
    await Promise.all([
      readArchivePages(),
      readWorks(),
      readExperiences(),
      readStickers(),
    ]);

  const profile: SiteProfile = {
    ...SITE_PROFILE,
    experience: initialExperiences.experience,
    otherExperience: initialExperiences.otherExperience,
  };

  const isDev = process.env.NODE_ENV === "development";

  return (
    <div className="min-h-[100dvh] md:h-[100dvh] md:overflow-hidden flex flex-col bg-[#F5F5F5] text-[#111111] print:h-auto print:overflow-visible print:bg-white">
      <SiteSubHeader activeRoute="arsip" />
      <div className="flex-1 min-h-0">
        <Suspense fallback={<div className="min-h-[100dvh] bg-[#F5F5F5]" />}>
          <IndexCurriculum
            profile={profile}
            works={initialWorks}
            stickers={initialStickers}
            initialWorkPages={initialWorkPages}
            isDev={isDev}
          />
        </Suspense>
      </div>
    </div>
  );
}
