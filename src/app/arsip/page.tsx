import { Suspense } from "react";
import type { Metadata } from "next";
import IndexCurriculum from "@/components/IndexCurriculum";
import { SITE_PROFILE, type SiteProfile } from "@/data/portfolio";
import {
  readArchivePages,
  readExperiences,
  readStickers,
} from "@/lib/archivePagesStore";

export const metadata: Metadata = {
  title: `Arsip | ${SITE_PROFILE.deskLabel}`,
  description:
    "Minimalist file-browser archive of selected works, professional experience, and community work.",
};

export default async function ArsipPage() {
  const [initialWorkPages, initialStickers, initialExperiences] =
    await Promise.all([
      readArchivePages(),
      readStickers(),
      readExperiences(),
    ]);

  const profile: SiteProfile = {
    ...SITE_PROFILE,
    experience: initialExperiences.experience,
    otherExperience: initialExperiences.otherExperience,
  };

  const isDev = process.env.NODE_ENV === "development";

  return (
    <div className="min-h-[100dvh] md:h-[100dvh] md:overflow-hidden bg-[#FFFDF9] text-[#1B1917] print:h-auto print:overflow-visible print:bg-white">
      <Suspense fallback={<div className="min-h-[100dvh] bg-[#FFFDF9]" />}>
        <IndexCurriculum
          profile={profile}
          stickers={initialStickers}
          initialWorkPages={initialWorkPages}
          isDev={isDev}
        />
      </Suspense>
    </div>
  );
}
