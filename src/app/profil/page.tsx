import type { Metadata } from "next";
import SiteSubHeader from "@/components/SiteSubHeader";
import ProfilView from "@/components/ProfilView";
import { SITE_PROFILE } from "@/data/portfolio";

export const metadata: Metadata = {
  title: `Profil | ${SITE_PROFILE.fullName}`,
  description:
    "Profil singkat, kapabilitas, foto diri, dan kontak resmi Muhammad Chattab El Faiz (AFZA).",
};

export default function ProfilPage() {
  return (
    <div className="min-h-[100dvh] desk-surface text-[#111111]">
      <SiteSubHeader activeRoute="profil" />

      <main>
        <ProfilView profile={SITE_PROFILE} />
      </main>
    </div>
  );
}
