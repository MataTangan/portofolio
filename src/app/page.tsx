import StudioDesk from "@/components/StudioDesk";
import { getArchiveEntryHref } from "@/data/portfolio";
import {
  readExperiences,
  readStickers,
  readWorks,
} from "@/lib/archivePagesStore";

export default async function Home() {
  const [stickers, works, experiences] = await Promise.all([
    readStickers(),
    readWorks(),
    readExperiences(),
  ]);

  const validIds = {
    works: new Set(works.map((w) => w.id)),
    experience: new Set(experiences.experience.map((e) => e.id)),
    community: new Set(experiences.otherExperience.map((c) => c.id)),
  };

  const stickerHrefs: Record<string, string> = {};
  for (const sticker of stickers) {
    const link = sticker.linkedEntry;
    if (link && validIds[link.section].has(link.id)) {
      stickerHrefs[sticker.id] = getArchiveEntryHref(link);
    }
  }

  return <StudioDesk stickers={stickers} stickerHrefs={stickerHrefs} />;
}
