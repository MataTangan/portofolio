import experiencesData from "./experiences.json";
import stickersData from "./stickers.json";
import worksData from "./works.json";

export type StickerShape =
  | "cutout"
  | "ticket"
  | "polaroid"
  | "starburst"
  | "pill"
  | "blob"
  | "custom-svg";

export type StickerTone = "cream" | "manila" | "charcoal" | "terracotta";

export const PROJECT_CATEGORIES = ["Branding", "UI", "Event"] as const;

export type ProjectCategory = (typeof PROJECT_CATEGORIES)[number];

export type ArchiveSection = "works" | "experience" | "community";

export interface StickerLink {
  section: ArchiveSection;
  id: string;
}

export interface WorkEntry {
  id: string;
  index: string;
  title: string;
  subtitle?: string;
  category: ProjectCategory;
  year: string;
  role: string;
  summary: string;
  deliverables: string[];
  tools: string[];
  highlights: string[];
  externalUrl?: string;
}

export interface CanvasSticker {
  id: string;
  index: string;
  title: string;
  subtitle?: string;
  category: ProjectCategory;
  year: string;
  shape: StickerShape;
  tone: StickerTone;
  leftPercent: number;
  topPercent: number;
  rotation: number;
  width?: number;
  dieCutBorder?: boolean;
  whiteOutline?: boolean;
  whiteOutlineWidth?: number;
  imageUrl?: string;
  customPath?: string;
  linkedEntry?: StickerLink;
}

export interface ExperienceEntry {
  id: string;
  role: string;
  organization: string;
  period: string;
  location?: string;
  summary: string;
  bullets?: string[];
}

export type ContactPlatform = "email" | "whatsapp" | "instagram" | "portfolio";

export interface ContactLink {
  id: ContactPlatform;
  platform: string;
  accountLabel: string;
  href: string;
  external?: boolean;
}

export interface SiteProfile {
  brandName: string;
  fullName: string;
  deskLabel: string;
  headline: string;
  subline: string;
  roles: string[];
  photoUrl: string;
  photoAlt: string;
  email: string;
  location: string;
  education: string;
  availability: string;
  bio: string;
  experience: ExperienceEntry[];
  otherExperience: ExperienceEntry[];
  capabilities: string[];
  contacts: ContactLink[];
}

export const DESK_CANVAS_SCALE = 1.75;

export const SITE_PROFILE: SiteProfile = {
  brandName: "AFZA",
  fullName: "Muhammad Chattab El Faiz",
  deskLabel: "Studio Desk",
  headline: "Graphic Designer, Photographer, Content Specialist & Video Editor.",
  subline:
    "Drag the desk to explore around, or move any sticker to arrange your view. Click a piece to open its project page.",
  roles: [
    "Graphic Designer",
    "Photographer",
    "Content Specialist",
    "Video Editor",
  ],
  photoUrl: "/images/profile-afza.jpg",
  photoAlt: "Foto profil Muhammad Chattab El Faiz",
  email: "afzamuhammad02@gmail.com",
  location: "Semarang, Indonesia",
  education: "S1 Sistem Informasi, Universitas Negeri Semarang",
  availability: "Terbuka untuk kolaborasi dan proyek terpilih",
  bio: "Muhammad Chattab El Faiz (AFZA), desainer grafis dan mahasiswa Sistem Informasi Universitas Negeri Semarang dengan pengalaman lebih dari 6 tahun sejak 2020 di bidang identitas visual, produksi konten media sosial, fotografi, dan penyuntingan video. Terbiasa bekerja sama dengan klien korporasi, UMKM, F&B, instansi pemerintah, serta lingkungan akademik, termasuk mengoordinasikan tim kreatif dan strategi visual untuk akun media sosial berskala besar.",
  experience: experiencesData.experience as ExperienceEntry[],
  otherExperience: experiencesData.otherExperience as ExperienceEntry[],
  capabilities: [
    "Brand Identity Design",
    "Graphic Design",
    "Social Media Content",
    "UI/UX Design",
    "Photography",
    "Video Editing & Motion",
  ],
  contacts: [
    {
      id: "email",
      platform: "Email",
      accountLabel: "afzamuhammad02@gmail.com",
      href: "mailto:afzamuhammad02@gmail.com",
      external: false,
    },
    {
      id: "whatsapp",
      platform: "WhatsApp",
      accountLabel: "0859-5149-2527",
      href: "https://wa.me/6285951492527",
      external: true,
    },
    {
      id: "instagram",
      platform: "Instagram",
      accountLabel: "@afffzzza",
      href: "https://www.instagram.com/afffzzza/",
      external: true,
    },
    {
      id: "portfolio",
      platform: "Portofolio Google Drive",
      accountLabel: "Portofolio · Google Drive",
      href: "https://drive.google.com/file/d/1erOIdZOjn1a1oRcA_JfOsV8zTDjmh5xr/view?usp=sharing",
      external: true,
    },
  ],
};

export const INITIAL_STICKERS: CanvasSticker[] =
  stickersData as CanvasSticker[];

export const INITIAL_WORKS: WorkEntry[] = worksData as WorkEntry[];

export function getStickerById(id: string): CanvasSticker | undefined {
  return INITIAL_STICKERS.find((item) => item.id === id);
}

export function getWorkById(id: string): WorkEntry | undefined {
  return INITIAL_WORKS.find((item) => item.id === id);
}

export const ARCHIVE_SECTION_PARAM: Record<ArchiveSection, string> = {
  works: "work",
  experience: "experience",
  community: "community",
};

export function getArchiveEntryHref(link: StickerLink): string {
  return `/arsip?${ARCHIVE_SECTION_PARAM[link.section]}=${encodeURIComponent(link.id)}`;
}
